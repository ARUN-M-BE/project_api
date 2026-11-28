import { connectMongo, Song } from "../models/index.js";
import { searchJioSaavn, type UnifiedSong } from "./jiosaavn.js";
import { searchITunes } from "./itunes.js";
import { searchAudius } from "./audius.js";

export async function unifiedSearch(query: string, limit = 30): Promise<{
  songs: UnifiedSong[];
  source: string;
}> {
  if (!query || query.trim().length === 0) {
    return { songs: [], source: "none" };
  }

  const cleanQuery = query.trim();

  // 1. Search local MongoDB first
  try {
    await connectMongo();
    const localSongs = await Song.find({
      $or: [
        { name: { $regex: cleanQuery, $options: "i" } },
        { artist: { $regex: cleanQuery, $options: "i" } },
        { album: { $regex: cleanQuery, $options: "i" } },
      ],
    })
      .limit(limit)
      .lean();

    if (localSongs.length > 0) {
      const formatted: UnifiedSong[] = localSongs.map((s) => ({
        id: s._id.toString(),
        title: s.name,
        artist: s.artist,
        album: s.album,
        artwork: s.imageURL,
        duration: 210,
        language: s.language,
        releaseYear: s.createdAt ? new Date(s.createdAt).getFullYear() : 2024,
        previewUrl: s.songURL,
        streamUrl: s.songURL,
        provider: "local",
      }));
      return { songs: formatted, source: "local" };
    }
  } catch (err) {
    console.warn("[unifiedSearch] MongoDB local search error:", err);
  }

  // 2. Fallback to JioSaavn
  try {
    const saavnSongs = await searchJioSaavn(cleanQuery, limit);
    if (saavnSongs.length > 0) {
      return { songs: saavnSongs, source: "jiosaavn" };
    }
  } catch (err) {
    console.warn("[unifiedSearch] JioSaavn fallback failed:", err);
  }

  // 3. Fallback to iTunes
  try {
    const itunesSongs = await searchITunes(cleanQuery, limit);
    if (itunesSongs.length > 0) {
      return { songs: itunesSongs, source: "itunes" };
    }
  } catch (err) {
    console.warn("[unifiedSearch] iTunes fallback failed:", err);
  }

  // 4. Fallback to Audius
  try {
    const audiusSongs = await searchAudius(cleanQuery, limit);
    return { songs: audiusSongs, source: "audius" };
  } catch (err) {
    console.warn("[unifiedSearch] Audius fallback failed:", err);
    return { songs: [], source: "error" };
  }
}
