import { connectMongo, Song, Album, Artist } from "../models/index.js";
import { searchJioSaavn, type UnifiedSong } from "./jiosaavn.js";
import { searchITunes } from "./itunes.js";
import { searchAudius } from "./audius.js";

function mapLocalSong(s: {
  _id: unknown;
  name: string;
  artist: string;
  album: string;
  imageURL: string;
  songURL: string;
  language: string;
  createdAt?: Date;
}): UnifiedSong {
  return {
    id: String(s._id),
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
  };
}

function dedupeSongs(songs: UnifiedSong[], limit: number): UnifiedSong[] {
  const seen = new Set<string>();
  const out: UnifiedSong[] = [];
  for (const song of songs) {
    const key = `${song.title.toLowerCase().trim()}::${song.artist.toLowerCase().trim()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(song);
    if (out.length >= limit) break;
  }
  return out;
}

export async function unifiedSearch(
  query: string,
  limit = 30,
  language?: string
): Promise<{ songs: UnifiedSong[]; source: string }> {
  if (!query || query.trim().length === 0) {
    return { songs: [], source: "none" };
  }

  const cleanQuery = query.trim();
  const perProvider = Math.min(limit, 15);
  const langFilter = language && language !== "all" ? language.toLowerCase() : null;

  const localPromise = (async (): Promise<UnifiedSong[]> => {
    try {
      await connectMongo();
      const filter: Record<string, unknown> = {
        $or: [
          { name: { $regex: cleanQuery, $options: "i" } },
          { artist: { $regex: cleanQuery, $options: "i" } },
          { album: { $regex: cleanQuery, $options: "i" } },
        ],
      };
      if (langFilter) filter.language = { $regex: `^${langFilter}$`, $options: "i" };
      const rows = await Song.find(filter).limit(perProvider).lean();
      return rows.map(mapLocalSong);
    } catch {
      return [];
    }
  })();

  const [localSongs, saavnSongs, itunesSongs, audiusSongs] = await Promise.all([
    localPromise,
    searchJioSaavn(langFilter ? `${cleanQuery} ${langFilter}` : cleanQuery, perProvider).catch(() => []),
    searchITunes(cleanQuery, perProvider).catch(() => []),
    searchAudius(cleanQuery, perProvider).catch(() => []),
  ]);

  const combined = dedupeSongs([...localSongs, ...saavnSongs, ...itunesSongs, ...audiusSongs], limit);
  const sources = [
    localSongs.length > 0 ? "local" : "",
    saavnSongs.length > 0 ? "jiosaavn" : "",
    itunesSongs.length > 0 ? "itunes" : "",
    audiusSongs.length > 0 ? "audius" : "",
  ].filter(Boolean);

  return {
    songs: combined,
    source: sources.join("+") || "none",
  };
}

export async function getTrendingSongs(language?: string, limit = 25): Promise<UnifiedSong[]> {
  const langFilter = language && language !== "all" ? language : undefined;
  let localSongs: UnifiedSong[] = [];

  try {
    await connectMongo();
    const query: Record<string, unknown> = langFilter ? { language: { $regex: `^${langFilter}$`, $options: "i" } } : {};
    const rows = await Song.find(query).sort({ playsCount: -1, createdAt: -1 }).limit(limit).lean();
    localSongs = rows.map(mapLocalSong);
  } catch {
    // Fallback to external trending
  }

  if (localSongs.length >= limit) {
    return localSongs.slice(0, limit);
  }

  const trendingQuery = langFilter ? `top ${langFilter} hits` : "top trending hits";
  const [saavn, itunes] = await Promise.all([
    searchJioSaavn(trendingQuery, 15).catch(() => []),
    searchITunes(trendingQuery, 10).catch(() => []),
  ]);

  return dedupeSongs([...localSongs, ...saavn, ...itunes], limit);
}

export async function getUnifiedArtist(idOrName: string) {
  const clean = decodeURIComponent(idOrName).trim();
  let artistDoc: { _id?: unknown; name: string; imageURL?: string; twetter?: string; instagram?: string } | null = null;
  let localSongs: UnifiedSong[] = [];

  try {
    await connectMongo();
    const isObjectId = /^[0-9a-fA-F]{24}$/.test(clean);
    artistDoc = isObjectId
      ? await Artist.findById(clean).lean()
      : await Artist.findOne({ name: { $regex: `^${clean}$`, $options: "i" } }).lean();

    const targetName = artistDoc?.name || clean;
    const rows = await Song.find({ artist: { $regex: targetName, $options: "i" } }).limit(30).lean();
    localSongs = rows.map(mapLocalSong);
  } catch {
    // Fallback to provider search
  }

  const artistName = artistDoc?.name || clean;
  const external = localSongs.length < 10 ? await unifiedSearch(artistName, 20) : { songs: [] };
  const songs = dedupeSongs([...localSongs, ...external.songs], 30);

  return {
    artist: {
      id: artistDoc?._id ? String(artistDoc._id) : artistName.toLowerCase().replace(/\s+/g, "-"),
      name: artistName,
      imageURL: artistDoc?.imageURL || songs[0]?.artwork || "",
      twitter: artistDoc?.twetter || "",
      instagram: artistDoc?.instagram || "",
    },
    songs,
  };
}

export async function getUnifiedAlbum(idOrTitle: string) {
  const clean = decodeURIComponent(idOrTitle).trim();
  let albumDoc: { _id?: unknown; name: string; imageURL?: string } | null = null;
  let localSongs: UnifiedSong[] = [];

  try {
    await connectMongo();
    const isObjectId = /^[0-9a-fA-F]{24}$/.test(clean);
    albumDoc = isObjectId
      ? await Album.findById(clean).lean()
      : await Album.findOne({ name: { $regex: `^${clean}$`, $options: "i" } }).lean();

    const targetTitle = albumDoc?.name || clean;
    const rows = await Song.find({ album: { $regex: targetTitle, $options: "i" } }).limit(30).lean();
    localSongs = rows.map(mapLocalSong);
  } catch {
    // Fallback to provider search
  }

  const albumTitle = albumDoc?.name || clean;
  const external = localSongs.length < 10 ? await unifiedSearch(albumTitle, 20) : { songs: [] };
  const songs = dedupeSongs([...localSongs, ...external.songs], 30);

  return {
    album: {
      id: albumDoc?._id ? String(albumDoc._id) : albumTitle.toLowerCase().replace(/\s+/g, "-"),
      title: albumTitle,
      name: albumTitle,
      imageURL: albumDoc?.imageURL || songs[0]?.artwork || "",
    },
    songs,
  };
}
