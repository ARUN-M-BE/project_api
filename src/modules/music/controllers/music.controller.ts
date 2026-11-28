import type { Request, Response } from "express";
import { connectMongo, Song, Album, Artist, User, SecurityEvent } from "../models/index.js";
import { getMusicEnv } from "../../../config/music-env.js";
import { verifyClerkToken } from "../auth/clerk.js";
import { createSessionToken, SESSION_COOKIE_NAME, type SessionPayload } from "../auth/session.js";
import { getImageKitAuth, deleteFromImageKit } from "../integrations/imagekit.js";
import { trackPlayTelemetry } from "../integrations/tinybird.js";
import { sendUserApprovalEmail } from "../integrations/resend.js";
import { unifiedSearch } from "../providers/index.js";
import { safeWaitUntil } from "../../../lib/waitUntil.js";
import type { AuthenticatedMusicRequest } from "../auth/middleware.js";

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
      // Backward-compatibility shim for clients expecting Firebase config structure
      firebase: {
        apiKey: env.CLERK_PUBLISHABLE_KEY || "",
        authDomain: "",
        projectId: "clerk-migrated",
      },
    });
  },

  async handleSession(req: Request, res: Response) {
    const env = getMusicEnv();
    const { token } = req.body;

    if (!token) {
      res.status(400).json({ success: false, error: "Missing token" });
      return;
    }

    try {
      await connectMongo();
      // Verify Clerk token
      const claims = await verifyClerkToken(token);

      // Determine initial user role & status
      const isAdminEmail = env.ADMIN_EMAILS.includes(claims.email.toLowerCase());
      const role = isAdminEmail ? "admin" : "member";
      const status = isAdminEmail ? "approved" : "approved"; // Default approved for clerk users

      // Find or upsert user in MongoDB
      let user = await User.findOne({
        $or: [{ user_id: claims.userId }, { email: claims.email.toLowerCase() }],
      });

      if (!user) {
        user = await User.create({
          user_id: claims.userId,
          email: claims.email.toLowerCase(),
          name: claims.name,
          imageURL: claims.imageURL || "",
          email_verified: claims.emailVerified,
          role,
          status,
          favorites: [],
        });
      } else {
        // Sync latest details
        user.name = claims.name || user.name;
        if (claims.imageURL) user.imageURL = claims.imageURL;
        if (isAdminEmail && user.role !== "superadmin") user.role = "admin";
        await user.save();
      }

      // Generate HMAC session token
      const sessionToken = await createSessionToken({
        sub: user._id.toString(),
        uid: user.user_id,
        email: user.email,
        name: user.name,
        role: user.role,
        status: user.status || "approved",
        imageURL: user.imageURL,
      });

      // Set cookie
      res.cookie(SESSION_COOKIE_NAME, sessionToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: env.SESSION_TTL_SECONDS * 1000,
        path: "/",
      });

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
        token: sessionToken,
      });
    } catch (err) {
      res.status(401).json({
        success: false,
        error: err instanceof Error ? err.message : "Authentication failed",
      });
    }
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

    res.cookie(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 86400 * 1000, // 24 hours
      path: "/",
    });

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

    // Cascade delete file from ImageKit if fileId is present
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
    const results = await unifiedSearch(q);
    res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
    res.json({ success: true, ...results });
  },

  // 3. Albums & Artists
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

  async deleteAlbum(req: Request, res: Response) {
    await connectMongo();
    const album = await Album.findByIdAndDelete(req.params.id);
    if (album?.fileId) {
      safeWaitUntil(deleteFromImageKit(album.fileId));
    }
    res.json({ success: true, message: "Album deleted" });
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

  async deleteArtist(req: Request, res: Response) {
    await connectMongo();
    const artist = await Artist.findByIdAndDelete(req.params.id);
    if (artist?.fileId) {
      safeWaitUntil(deleteFromImageKit(artist.fileId));
    }
    res.json({ success: true, message: "Artist deleted" });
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
    res.json({ success: true, user });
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
    if (exists) {
      user.favorites = favorites.filter((id) => id !== songId);
    } else {
      user.favorites = [...favorites, songId];
    }

    await user.save();
    res.json({ success: true, favorites: user.favorites, isFavorite: !exists });
  },

  // 5. Health & Security telemetry
  async getHealth(req: Request, res: Response) {
    const { checkMusicHealth } = await import("../services/health.service.js");
    const health = await checkMusicHealth();
    res.status(health.status === "ok" ? 200 : 200).json({ success: true, ...health });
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
