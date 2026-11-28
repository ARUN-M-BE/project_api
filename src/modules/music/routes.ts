import { Router } from "express";
import { MusicController } from "./controllers/music.controller.js";
import { requireMusicAuth, requireMusicAdmin, optionalMusicAuth } from "./auth/middleware.js";
import { createRateLimiter } from "../../middleware/rateLimit.js";

export const musicRouter = Router();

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
      search: `${req.baseUrl}/search`,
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
musicRouter.post("/auth/session", authLimiter, MusicController.handleSession);
musicRouter.post("/auth/guest", authLimiter, MusicController.handleGuestSession);
musicRouter.get("/auth/imagekit", requireMusicAuth, MusicController.getImageKitAuth);

// Songs Catalog
musicRouter.get("/songs", generalLimiter, MusicController.getSongs);
musicRouter.get("/songs/:id", generalLimiter, MusicController.getSongById);
musicRouter.post("/songs", requireMusicAdmin, writeLimiter, MusicController.createSong);
musicRouter.put("/songs/:id", requireMusicAdmin, writeLimiter, MusicController.updateSong);
musicRouter.delete("/songs/:id", requireMusicAdmin, writeLimiter, MusicController.deleteSong);
musicRouter.post("/songs/bulk", requireMusicAdmin, writeLimiter, MusicController.bulkCreateSongs);
musicRouter.post("/songs/:id/play", optionalMusicAuth, MusicController.playSong);

// Search (supports both /search and /music/search)
musicRouter.get(["/search", "/music/search"], generalLimiter, MusicController.search);

// Albums & Artists
musicRouter.get("/albums", generalLimiter, MusicController.getAlbums);
musicRouter.post("/albums", requireMusicAdmin, writeLimiter, MusicController.createAlbum);
musicRouter.delete("/albums/:id", requireMusicAdmin, writeLimiter, MusicController.deleteAlbum);
musicRouter.get("/artists", generalLimiter, MusicController.getArtists);
musicRouter.post("/artists", requireMusicAdmin, writeLimiter, MusicController.createArtist);
musicRouter.delete("/artists/:id", requireMusicAdmin, writeLimiter, MusicController.deleteArtist);

// Users & Favorites
musicRouter.get("/users", requireMusicAdmin, MusicController.getUsers);
musicRouter.patch("/users/:id/status", requireMusicAdmin, MusicController.updateUserStatus);
musicRouter.patch("/users/:id/role", requireMusicAdmin, MusicController.updateUserRole);
musicRouter.post("/users/favorites", requireMusicAuth, MusicController.toggleFavorite);

// Health & Security
musicRouter.get("/health", MusicController.getHealth);
musicRouter.post("/security/csp-report", MusicController.logCspReport);
