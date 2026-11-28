import { fetchWithTimeout } from "../../../lib/http.js";
import type { UnifiedSong } from "./jiosaavn.js";

const DEFAULT_COVER = "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500&h=500&fit=crop";

export async function searchITunes(query: string, limit = 20): Promise<UnifiedSong[]> {
  try {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(
      query
    )}&media=music&entity=song&limit=${limit}`;

    const res = await fetchWithTimeout(url, {
      headers: { "User-Agent": "Mozilla/5.0" },
      timeoutMs: 8000,
    });

    if (!res.ok) return [];
    const data = (await res.json()) as { results?: any[] };
    const results = data.results || [];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return results.map((item: any) => {
      const artwork = (item.artworkUrl100 || "").replace("100x100bb", "600x600bb") || DEFAULT_COVER;
      const duration = Math.round((item.trackTimeMillis || 210000) / 1000);
      const releaseYear = item.releaseDate ? new Date(item.releaseDate).getFullYear() : 2024;

      return {
        id: `itunes_${item.trackId}`,
        title: item.trackName || "Unknown Song",
        artist: item.artistName || "Unknown Artist",
        album: item.collectionName || "Single",
        artwork,
        duration,
        language: "English",
        releaseYear,
        previewUrl: item.previewUrl || "",
        streamUrl: item.previewUrl || "",
        provider: "itunes" as const,
        externalUrl: item.trackViewUrl,
      };
    });
  } catch (err) {
    console.warn("[iTunes] Search failed:", err);
    return [];
  }
}
