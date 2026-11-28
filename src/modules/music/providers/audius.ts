import { fetchWithTimeout } from "../../../lib/http.js";
import type { UnifiedSong } from "./jiosaavn.js";

const AUDIUS_HOST = "https://discoveryprovider.audius.co";
const DEFAULT_COVER = "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500&h=500&fit=crop";

export async function searchAudius(query: string, limit = 20): Promise<UnifiedSong[]> {
  try {
    const url = `${AUDIUS_HOST}/v1/tracks/search?query=${encodeURIComponent(
      query
    )}&limit=${limit}&app_name=GoodMusicApp`;

    const res = await fetchWithTimeout(url, { timeoutMs: 8000 });
    if (!res.ok) return [];

    const json = (await res.json()) as { data?: any[] };
    const tracks = json.data || [];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return tracks.map((track: any) => {
      const artwork = track.artwork?.["480x480"] || track.artwork?.["150x150"] || DEFAULT_COVER;
      const streamUrl = `${AUDIUS_HOST}/v1/tracks/${track.id}/stream?app_name=GoodMusicApp`;

      return {
        id: `audius_${track.id}`,
        title: track.title || "Unknown Song",
        artist: track.user?.name || "Audius Artist",
        album: "Audius Release",
        artwork,
        duration: track.duration || 180,
        language: "International",
        releaseYear: track.release_date ? new Date(track.release_date).getFullYear() : 2024,
        previewUrl: streamUrl,
        streamUrl,
        provider: "audius" as const,
        externalUrl: `https://audius.co${track.permalink}`,
      };
    });
  } catch (err) {
    console.warn("[Audius] Search failed:", err);
    return [];
  }
}
