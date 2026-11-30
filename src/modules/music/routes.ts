import { Router } from "express";
import multer from "multer";
import { MusicController } from "./controllers/music.controller.js";
import { requireMusicAuth, requireMusicAdmin, optionalMusicAuth } from "./auth/middleware.js";
import { createRateLimiter } from "../../middleware/rateLimit.js";

export const musicRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });

// Root API metadata
musicRouter.get(["/", ""], (req, res) => {
  res.json({
    status: "ok",
    module: "Good Music API",
    version: "1.0.0",
    docs: "/dashboard",
    endpoints: {
      health: `${req.baseUrl}/health`,
      songs: `${req.baseUrl}/songs`,
      albums: `${req.baseUrl}/albums`,
      artists: `${req.baseUrl}/artists`,
      search: `${req.baseUrl}/music/search`,
      trending: `${req.baseUrl}/music/trending`,
      authConfig: `${req.baseUrl}/config/auth`,
    },
  });
});

// Rate limiters
const generalLimiter = createRateLimiter({ windowMs: 60000, max: 120 });
const authLimiter = createRateLimiter({ windowMs: 60000, max: 30 });
const writeLimiter = createRateLimiter({ windowMs: 60000, max: 40 });

// Config & Auth
musicRouter.get("/config/firebase", MusicController.getAuthConfig);
musicRouter.get("/config/clerk", MusicController.getAuthConfig);
musicRouter.get("/config/auth", MusicController.getAuthConfig);
musicRouter.get("/auth/session", MusicController.getSession);
musicRouter.post("/auth/session", authLimiter, MusicController.handleSession);
musicRouter.delete("/auth/session", MusicController.deleteSession);
musicRouter.post("/auth/guest", authLimiter, MusicController.handleGuestSession);
musicRouter.get("/auth/imagekit", requireMusicAuth, MusicController.getImageKitAuth);

// Media (ImageKit)
musicRouter.post("/media/upload", requireMusicAdmin, upload.single("file"), MusicController.uploadMedia);
musicRouter.delete("/media/delete/:fileId", requireMusicAdmin, MusicController.deleteMedia);

// Songs Catalog
musicRouter.get("/songs", generalLimiter, MusicController.getSongs);
musicRouter.get("/songs/:id", generalLimiter, MusicController.getSongById);
musicRouter.post("/songs", requireMusicAdmin, writeLimiter, MusicController.createSong);
musicRouter.put("/songs/:id", requireMusicAdmin, writeLimiter, MusicController.updateSong);
musicRouter.delete("/songs/:id", requireMusicAdmin, writeLimiter, MusicController.deleteSong);
musicRouter.post("/songs/bulk", requireMusicAdmin, writeLimiter, MusicController.bulkCreateSongs);
musicRouter.put("/songs/:id/play", optionalMusicAuth, MusicController.playSong);
musicRouter.post("/songs/:id/play", optionalMusicAuth, MusicController.playSong);

// Unified Discovery & Playlists
musicRouter.get(["/search", "/music/search"], generalLimiter, MusicController.search);
musicRouter.get("/music/trending", generalLimiter, MusicController.getTrending);
musicRouter.get("/music/artist/:idOrName", generalLimiter, MusicController.getArtistDiscovery);
musicRouter.get("/music/album/:idOrTitle", generalLimiter, MusicController.getAlbumDiscovery);
musicRouter.get("/music/playlists", requireMusicAuth, MusicController.getPlaylists);
musicRouter.post("/music/playlists", requireMusicAuth, writeLimiter, MusicController.createPlaylist);
musicRouter.put("/music/playlists", requireMusicAuth, writeLimiter, MusicController.updatePlaylist);
musicRouter.put("/music/playlists/:id", requireMusicAuth, writeLimiter, MusicController.updatePlaylist);
musicRouter.delete("/music/playlists", requireMusicAuth, writeLimiter, MusicController.deletePlaylist);
musicRouter.delete("/music/playlists/:id", requireMusicAuth, writeLimiter, MusicController.deletePlaylist);

// Albums & Artists CRUD + Bulk
musicRouter.get("/albums", generalLimiter, MusicController.getAlbums);
musicRouter.post("/albums", requireMusicAdmin, writeLimiter, MusicController.createAlbum);
musicRouter.post("/albums/bulk", requireMusicAdmin, writeLimiter, MusicController.bulkCreateAlbums);
musicRouter.put("/albums/:id", requireMusicAdmin, writeLimiter, MusicController.updateAlbum);
musicRouter.delete("/albums/:id", requireMusicAdmin, writeLimiter, MusicController.deleteAlbum);

musicRouter.get("/artists", generalLimiter, MusicController.getArtists);
musicRouter.post("/artists", requireMusicAdmin, writeLimiter, MusicController.createArtist);
musicRouter.post("/artists/bulk", requireMusicAdmin, writeLimiter, MusicController.bulkCreateArtists);
musicRouter.put("/artists/:id", requireMusicAdmin, writeLimiter, MusicController.updateArtist);
musicRouter.delete("/artists/:id", requireMusicAdmin, writeLimiter, MusicController.deleteArtist);

// Users & Favorites
musicRouter.get("/users", requireMusicAdmin, MusicController.getUsers);
musicRouter.put("/users/:id/status", requireMusicAdmin, MusicController.updateUserStatus);
musicRouter.patch("/users/:id/status", requireMusicAdmin, MusicController.updateUserStatus);
musicRouter.put("/users/:id/role", requireMusicAdmin, MusicController.updateUserRole);
musicRouter.patch("/users/:id/role", requireMusicAdmin, MusicController.updateUserRole);
musicRouter.delete("/users/:id", requireMusicAdmin, MusicController.deleteUser);
musicRouter.get("/users/favorites", requireMusicAuth, MusicController.getFavorites);
musicRouter.post("/users/favorites", requireMusicAuth, MusicController.toggleFavorite);

// Health, Integrations & Security
musicRouter.get("/health", MusicController.getHealth);
musicRouter.get("/health/crud", MusicController.getHealthCrud);
musicRouter.post("/health/crud", requireMusicAdmin, MusicController.postHealthCrud);
musicRouter.get("/integrations/health", MusicController.getIntegrationsHealth);
musicRouter.post("/security/csp-report", MusicController.logCspReport);
