import type { Request, Response } from "express";
import { connectMongo, Song, Album, Artist, User, Playlist, SecurityEvent, AnalyticsEvent } from "../models/index.js";
import { getMusicEnv } from "../../../config/music-env.js";
import { verifyClerkToken } from "../auth/clerk.js";
import {
  createSessionToken,
  verifySessionToken,
  SESSION_COOKIE_NAME,
} from "../auth/session.js";
import { getImageKitAuth, uploadToImageKit, deleteFromImageKit } from "../integrations/imagekit.js";
import { trackPlayTelemetry } from "../integrations/tinybird.js";
import { sendUserApprovalEmail } from "../integrations/resend.js";
import {
  unifiedSearch,
  getTrendingSongs,
  getUnifiedArtist,
  getUnifiedAlbum,
} from "../providers/index.js";
import { fetchWithTimeout } from "../../../lib/http.js";
import { safeWaitUntil } from "../../../lib/waitUntil.js";
import type { AuthenticatedMusicRequest } from "../auth/middleware.js";

function getSessionCookieOptions(req: Request, maxAgeMs: number) {
  const isProd = process.env.NODE_ENV === "production";
  const host = req.header("host") || "";
  const isLocalhost = host.includes("localhost") || host.includes("127.0.0.1");
  const useCrossOriginProd = isProd && !isLocalhost;

  return {
    httpOnly: true,
    secure: useCrossOriginProd,
    sameSite: (useCrossOriginProd ? "none" : "lax") as "none" | "lax",
    maxAge: maxAgeMs,
    path: "/",
  };
}

function isAdminRole(role?: string) {
  return role === "admin" || role === "superadmin";
}

export const MusicController = {
  // 1. Auth & Config
  async getAuthConfig(req: Request, res: Response) {
    const env = getMusicEnv();
    res.json({
      success: true,
      authProvider: "clerk",
      clerk: {
        publishableKey: env.CLERK_PUBLISHABLE_KEY || "",
      },
      firebase: {
        apiKey: env.CLERK_PUBLISHABLE_KEY || "",
        authDomain: "",
        projectId: "clerk-migrated",
      },
    });
  },

  async getSession(req: Request, res: Response) {
    const token =
      req.cookies?.[SESSION_COOKIE_NAME] ||
      req.header("authorization")?.replace(/^Bearer\s+/i, "");

    const verification = await verifySessionToken(token);
    if (!verification.valid) {
      res.status(401).json({ success: false, error: "Unauthenticated" });
      return;
    }

    const payload = verification.payload;
    const isAdmin = isAdminRole(payload.role);
    res.json({
      success: true,
      user: {
        id: payload.sub,
        uid: payload.uid,
        email: payload.email,
        name: payload.name,
        role: payload.role,
        status: payload.status,
        imageURL: payload.imageURL || "",
        isGuest: payload.sub.startsWith("guest_"),
      },
      isAdmin,
    });
  },

  async handleSession(req: Request, res: Response) {
    const env = getMusicEnv();
    const rawToken = req.body?.token || req.body?.clerkToken || req.body?.idToken;

    if (!rawToken) {
      res.status(400).json({ success: false, error: "Missing token" });
      return;
    }

    try {
      await connectMongo();
      const claims = await verifyClerkToken(rawToken);
      const emailLower = claims.email.toLowerCase();
      const isAdminEmail = env.ADMIN_EMAILS.includes(emailLower);

      let user = await User.findOne({
        $or: [{ user_id: claims.userId }, { email: emailLower }],
      });

      if (!user) {
        user = await User.create({
          user_id: claims.userId,
          email: emailLower,
          name: claims.name,
          imageURL: claims.imageURL || "",
          email_verified: claims.emailVerified,
          role: isAdminEmail ? "superadmin" : "member",
          status: isAdminEmail ? "approved" : "pending",
          favorites: [],
        });
      } else {
        user.name = claims.name || user.name;
        if (claims.imageURL) user.imageURL = claims.imageURL;
        if (isAdminEmail) {
          user.role = "superadmin";
          user.status = "approved";
        }
        await user.save();
      }

      const sessionToken = await createSessionToken({
        sub: user._id.toString(),
        uid: user.user_id,
        email: user.email,
        name: user.name,
        role: user.role,
        status: user.status || "pending",
        imageURL: user.imageURL,
      });

      res.cookie(
        SESSION_COOKIE_NAME,
        sessionToken,
        getSessionCookieOptions(req, env.SESSION_TTL_SECONDS * 1000)
      );

      const isAdmin = isAdminRole(user.role);
      res.json({
        success: true,
        user: {
          id: user._id,
          email: user.email,
          name: user.name,
          role: user.role,
          status: user.status,
          imageURL: user.imageURL,
          favorites: user.favorites,
        },
        isAdmin,
        token: sessionToken,
      });
    } catch (err) {
      res.status(401).json({
        success: false,
        error: err instanceof Error ? err.message : "Authentication failed",
      });
    }
  },

  async deleteSession(req: Request, res: Response) {
    res.clearCookie(SESSION_COOKIE_NAME, getSessionCookieOptions(req, 0));
    res.json({ success: true, message: "Session cleared" });
  },

  async handleGuestSession(req: Request, res: Response) {
    const env = getMusicEnv();
    if (!env.ALLOW_GUEST_SESSIONS) {
      res.status(403).json({ success: false, error: "Guest sessions are disabled" });
      return;
    }

    const guestId = `guest_${Math.random().toString(36).substring(2, 10)}`;
    const sessionToken = await createSessionToken({
      sub: guestId,
      uid: guestId,
      email: `${guestId}@guest.arun-m.in`,
      name: "Guest Listener",
      role: "member",
      status: "approved",
    });

    res.cookie(SESSION_COOKIE_NAME, sessionToken, getSessionCookieOptions(req, 86400 * 1000));

    res.json({
      success: true,
      user: {
        id: guestId,
        name: "Guest Listener",
        role: "member",
        status: "approved",
        isGuest: true,
      },
      token: sessionToken,
    });
  },

  async getImageKitAuth(req: Request, res: Response) {
    try {
      const auth = getImageKitAuth();
      res.json(auth);
    } catch (err) {
      res.status(500).json({ success: false, error: (err as Error).message });
    }
  },

  // 2. Songs Catalog & Search
  async getSongs(req: Request, res: Response) {
    await connectMongo();
    const { category, language, search, sortBy } = req.query;

    const query: Record<string, unknown> = {};
    if (category && category !== "all") query.category = category;
    if (language && language !== "all") query.language = language;
    if (search) {
      query.$or = [
        { name: { $regex: String(search), $options: "i" } },
        { artist: { $regex: String(search), $options: "i" } },
        { album: { $regex: String(search), $options: "i" } },
      ];
    }

    const sortOption: Record<string, 1 | -1> =
      sortBy === "popular" ? { playsCount: -1 } : { createdAt: -1 };

    const songs = await Song.find(query).sort(sortOption).limit(100).lean();

    res.setHeader("Cache-Control", "public, s-maxage=30, stale-while-revalidate=120");
    res.json({ success: true, songs });
  },

  async getSongById(req: Request, res: Response) {
    await connectMongo();
    const song = await Song.findById(req.params.id).lean();
    if (!song) {
      res.status(404).json({ success: false, error: "Song not found" });
      return;
    }
    res.json({ success: true, song });
  },

  async createSong(req: Request, res: Response) {
    await connectMongo();
    const song = await Song.create(req.body);
    res.status(201).json({ success: true, song });
  },

  async updateSong(req: Request, res: Response) {
    await connectMongo();
    const song = await Song.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!song) {
      res.status(404).json({ success: false, error: "Song not found" });
      return;
    }
    res.json({ success: true, song });
  },

  async deleteSong(req: Request, res: Response) {
    await connectMongo();
    const song = await Song.findByIdAndDelete(req.params.id);
    if (!song) {
      res.status(404).json({ success: false, error: "Song not found" });
      return;
    }

    if (song.fileId) {
      safeWaitUntil(deleteFromImageKit(song.fileId));
    }

    res.json({ success: true, message: "Song deleted" });
  },

  async bulkCreateSongs(req: Request, res: Response) {
    await connectMongo();
    const { songs } = req.body;
    if (!Array.isArray(songs) || songs.length === 0) {
      res.status(400).json({ success: false, error: "Invalid songs list" });
      return;
    }
    if (songs.length > 100) {
      res.status(400).json({ success: false, error: "Batch size exceeds limit (maximum 100 rows per request)" });
      return;
    }

    const inserted = await Song.insertMany(songs);
    res.status(201).json({ success: true, count: inserted.length, songs: inserted });
  },

  async playSong(req: Request, res: Response) {
    await connectMongo();
    const { id } = req.params;

    const song = await Song.findByIdAndUpdate(
      id,
      { $inc: { playsCount: 1 } },
      { new: true }
    );

    const session = (req as AuthenticatedMusicRequest).session;
    safeWaitUntil(
      trackPlayTelemetry({
        songId: id,
        name: song?.name,
        actorId: session?.sub,
        language: song?.language,
      })
    );

    res.json({ success: true, playsCount: song?.playsCount || 1 });
  },

  async search(req: Request, res: Response) {
    const q = String(req.query.q || req.query.query || "");
    const limit = Math.min(50, Math.max(1, Number.parseInt(String(req.query.limit ?? "30"), 10) || 30));
    const language = req.query.language ? String(req.query.language) : undefined;
    const results = await unifiedSearch(q, limit, language);
    res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
    res.json({ success: true, ...results });
  },

  async getTrending(req: Request, res: Response) {
    const language = req.query.language ? String(req.query.language) : undefined;
    const limit = Math.min(50, Math.max(1, Number.parseInt(String(req.query.limit ?? "25"), 10) || 25));
    const songs = await getTrendingSongs(language, limit);
    res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
    res.json({ success: true, songs });
  },

  async getArtistDiscovery(req: Request, res: Response) {
    const result = await getUnifiedArtist(req.params.idOrName);
    res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
    res.json({ success: true, ...result });
  },

  async getAlbumDiscovery(req: Request, res: Response) {
    const result = await getUnifiedAlbum(req.params.idOrTitle);
    res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
    res.json({ success: true, ...result });
  },

  // 3. Albums & Artists CRUD + Bulk
  async getAlbums(req: Request, res: Response) {
    await connectMongo();
    const albums = await Album.find().sort({ createdAt: -1 }).limit(100).lean();
    res.json({ success: true, albums });
  },

  async createAlbum(req: Request, res: Response) {
    await connectMongo();
    const album = await Album.create(req.body);
    res.status(201).json({ success: true, album });
  },

  async updateAlbum(req: Request, res: Response) {
    await connectMongo();
    const album = await Album.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!album) {
      res.status(404).json({ success: false, error: "Album not found" });
      return;
    }
    res.json({ success: true, album });
  },

  async deleteAlbum(req: Request, res: Response) {
    await connectMongo();
    const album = await Album.findByIdAndDelete(req.params.id);
    if (album?.fileId) {
      safeWaitUntil(deleteFromImageKit(album.fileId));
    }
    res.json({ success: true, message: "Album deleted" });
  },

  async bulkCreateAlbums(req: Request, res: Response) {
    await connectMongo();
    const { albums } = req.body;
    if (!Array.isArray(albums) || albums.length === 0) {
      res.status(400).json({ success: false, error: "Invalid albums list" });
      return;
    }
    if (albums.length > 100) {
      res.status(400).json({ success: false, error: "Batch size exceeds limit (maximum 100 rows)" });
      return;
    }
    const inserted = await Album.insertMany(albums);
    res.status(201).json({ success: true, count: inserted.length, albums: inserted });
  },

  async getArtists(req: Request, res: Response) {
    await connectMongo();
    const artists = await Artist.find().sort({ createdAt: -1 }).limit(100).lean();
    res.json({ success: true, artists });
  },

  async createArtist(req: Request, res: Response) {
    await connectMongo();
    const artist = await Artist.create(req.body);
    res.status(201).json({ success: true, artist });
  },

  async updateArtist(req: Request, res: Response) {
    await connectMongo();
    const artist = await Artist.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!artist) {
      res.status(404).json({ success: false, error: "Artist not found" });
      return;
    }
    res.json({ success: true, artist });
  },

  async deleteArtist(req: Request, res: Response) {
    await connectMongo();
    const artist = await Artist.findByIdAndDelete(req.params.id);
    if (artist?.fileId) {
      safeWaitUntil(deleteFromImageKit(artist.fileId));
    }
    res.json({ success: true, message: "Artist deleted" });
  },

  async bulkCreateArtists(req: Request, res: Response) {
    await connectMongo();
    const { artists } = req.body;
    if (!Array.isArray(artists) || artists.length === 0) {
      res.status(400).json({ success: false, error: "Invalid artists list" });
      return;
    }
    if (artists.length > 100) {
      res.status(400).json({ success: false, error: "Batch size exceeds limit (maximum 100 rows)" });
      return;
    }
    const inserted = await Artist.insertMany(artists);
    res.status(201).json({ success: true, count: inserted.length, artists: inserted });
  },

  // 4. Users & Favorites
  async getUsers(req: Request, res: Response) {
    await connectMongo();
    const users = await User.find().sort({ createdAt: -1 }).lean();
    res.json({ success: true, users });
  },

  async updateUserStatus(req: Request, res: Response) {
    await connectMongo();
    const { status } = req.body;
    const user = await User.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!user) {
      res.status(404).json({ success: false, error: "User not found" });
      return;
    }

    if (status === "approved" && user.email) {
      safeWaitUntil(sendUserApprovalEmail(user.email, user.name));
    }

    res.json({ success: true, user });
  },

  async updateUserRole(req: Request, res: Response) {
    await connectMongo();
    const { role } = req.body;
    const user = await User.findByIdAndUpdate(req.params.id, { role }, { new: true });
    if (!user) {
      res.status(404).json({ success: false, error: "User not found" });
      return;
    }
    res.json({ success: true, user });
  },

  async deleteUser(req: Request, res: Response) {
    await connectMongo();
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) {
      res.status(404).json({ success: false, error: "User not found" });
      return;
    }
    res.json({ success: true, message: "User deleted" });
  },

  async getFavorites(req: Request, res: Response) {
    await connectMongo();
    const session = (req as AuthenticatedMusicRequest).session;
    if (!session || session.sub.startsWith("guest_")) {
      res.json({ success: true, favorites: [] });
      return;
    }
    const user = await User.findById(session.sub).select("favorites").lean();
    res.json({ success: true, favorites: user?.favorites || [] });
  },

  async toggleFavorite(req: Request, res: Response) {
    await connectMongo();
    const session = (req as AuthenticatedMusicRequest).session;
    if (!session) {
      res.status(401).json({ success: false, error: "Unauthorized" });
      return;
    }

    const { songId } = req.body;
    if (!songId) {
      res.status(400).json({ success: false, error: "Missing songId" });
      return;
    }

    const user = await User.findById(session.sub);
    if (!user) {
      res.status(404).json({ success: false, error: "User not found" });
      return;
    }

    const favorites = user.favorites || [];
    const exists = favorites.includes(songId);
    user.favorites = exists ? favorites.filter((id) => id !== songId) : [...favorites, songId];

    await user.save();
    res.json({ success: true, favorites: user.favorites, isFavorite: !exists });
  },

  // 5. User-Scoped Playlists
  async getPlaylists(req: Request, res: Response) {
    await connectMongo();
    const session = (req as AuthenticatedMusicRequest).session;
    const playlists = await Playlist.find({ userId: session!.sub }).sort({ createdAt: -1 }).lean();
    res.json({ success: true, playlists });
  },

  async createPlaylist(req: Request, res: Response) {
    await connectMongo();
    const session = (req as AuthenticatedMusicRequest).session;
    const { name, description, coverImage, songs } = req.body;
    if (!name) {
      res.status(400).json({ success: false, error: "Playlist name is required" });
      return;
    }
    const playlist = await Playlist.create({
      name,
      description: description || "",
      coverImage: coverImage || "",
      songs: Array.isArray(songs) ? songs : [],
      userId: session!.sub,
    });
    res.status(201).json({ success: true, playlist });
  },

  async updatePlaylist(req: Request, res: Response) {
    await connectMongo();
    const session = (req as AuthenticatedMusicRequest).session;
    const id = req.params.id || req.body?.id;
    if (!id) {
      res.status(400).json({ success: false, error: "Playlist id is required" });
      return;
    }
    const playlist = await Playlist.findOneAndUpdate(
      { _id: id, userId: session!.sub },
      req.body,
      { new: true }
    );
    if (!playlist) {
      res.status(404).json({ success: false, error: "Playlist not found" });
      return;
    }
    res.json({ success: true, playlist });
  },

  async deletePlaylist(req: Request, res: Response) {
    await connectMongo();
    const session = (req as AuthenticatedMusicRequest).session;
    const id = req.params.id || req.query.id || req.body?.id;
    if (!id) {
      res.status(400).json({ success: false, error: "Playlist id is required" });
      return;
    }
    const deleted = await Playlist.findOneAndDelete({ _id: String(id), userId: session!.sub });
    if (!deleted) {
      res.status(404).json({ success: false, error: "Playlist not found" });
      return;
    }
    res.json({ success: true, message: "Playlist deleted" });
  },

  // 6. Media Upload & Delete (ImageKit)
  async uploadMedia(req: Request, res: Response) {
    const file = (req as Request & { file?: Express.Multer.File }).file;
    if (!file) {
      res.status(400).json({ success: false, error: "Missing multipart file" });
      return;
    }
    try {
      const folder = String(req.body?.folder || "/good-music");
      const uploaded = await uploadToImageKit(file.buffer, file.originalname, folder);
      res.status(201).json({ success: true, ...uploaded });
    } catch (err) {
      res.status(500).json({ success: false, error: (err as Error).message });
    }
  },

  async deleteMedia(req: Request, res: Response) {
    const { fileId } = req.params;
    const ok = await deleteFromImageKit(fileId);
    res.json({ success: ok, fileId });
  },

  // 7. Health, CRUD Smoke Test, Integrations & Security Telemetry
  async getHealth(req: Request, res: Response) {
    const { checkMusicHealth } = await import("../services/health.service.js");
    const health = await checkMusicHealth();
    res.status(200).json({ success: true, ...health });
  },

  async getHealthCrud(req: Request, res: Response) {
    try {
      await connectMongo();
      const count = await Song.countDocuments();
      res.json({ success: true, status: "ok", songCount: count });
    } catch (err) {
      res.status(500).json({ success: false, status: "error", error: (err as Error).message });
    }
  },

  async postHealthCrud(req: Request, res: Response) {
    try {
      await connectMongo();
      const created = await AnalyticsEvent.create({ name: "health_crud_smoke", provider: "smoke" });
      const fetched = await AnalyticsEvent.findById(created._id).lean();
      await AnalyticsEvent.findByIdAndDelete(created._id);
      res.json({ success: true, status: "ok", verified: Boolean(fetched) });
    } catch (err) {
      res.status(500).json({ success: false, status: "error", error: (err as Error).message });
    }
  },

  async getIntegrationsHealth(req: Request, res: Response) {
    const env = getMusicEnv();
    const probe = req.query.probe === "1";

    const integrations: Array<{ name: string; configured: boolean; status: string; latencyMs?: number }> = [
      { name: "clerk", configured: Boolean(env.CLERK_SECRET_KEY), status: env.CLERK_SECRET_KEY ? "configured" : "missing" },
      { name: "imagekit", configured: Boolean(env.IMAGEKIT_PUBLIC_KEY && env.IMAGEKIT_PRIVATE_KEY), status: env.IMAGEKIT_PRIVATE_KEY ? "configured" : "missing" },
      { name: "tinybird", configured: Boolean(env.TINYBIRD_TOKEN), status: env.TINYBIRD_TOKEN ? "configured" : "missing" },
      { name: "resend", configured: Boolean(env.RESEND_API_KEY), status: env.RESEND_API_KEY ? "configured" : "missing" },
      { name: "upstash", configured: Boolean(env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN), status: env.UPSTASH_REDIS_REST_URL ? "configured" : "missing" },
    ];

    if (probe && env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN) {
      const start = Date.now();
      try {
        const pingRes = await fetchWithTimeout(`${env.UPSTASH_REDIS_REST_URL}/ping`, {
          headers: { Authorization: `Bearer ${env.UPSTASH_REDIS_REST_TOKEN}` },
          timeoutMs: 3000,
        });
        const upstash = integrations.find((i) => i.name === "upstash");
        if (upstash) {
          upstash.status = pingRes.ok ? "ok" : "degraded";
          upstash.latencyMs = Date.now() - start;
        }
      } catch {
        const upstash = integrations.find((i) => i.name === "upstash");
        if (upstash) upstash.status = "error";
      }
    }

    res.json({ success: true, integrations });
  },

  async logCspReport(req: Request, res: Response) {
    const report = req.body?.["csp-report"] || req.body;
    safeWaitUntil(
      (async () => {
        try {
          await connectMongo();
          await SecurityEvent.create({
            type: "csp_violation",
            severity: "warning",
            path: req.originalUrl,
            meta: report,
          });
        } catch {
          // Ignore
        }
      })()
    );
    res.status(204).end();
  },
};
