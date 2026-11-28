import { fetchWithTimeout } from "../../../lib/http.js";

export interface UnifiedSong {
  id: string;
  title: string;
  artist: string;
  album: string;
  artwork: string;
  duration: number;
  language: string;
  releaseYear: number;
  previewUrl: string;
  streamUrl: string;
  provider: "local" | "jiosaavn" | "itunes" | "audius";
  externalUrl?: string;
}

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
const DEFAULT_COVER = "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500&h=500&fit=crop";

export function cleanHtmlEntities(str: string): string {
  if (!str) return "";
  return str
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

export async function searchJioSaavn(query: string, limit = 20): Promise<UnifiedSong[]> {
  try {
    const url = `https://www.jiosaavn.com/api.php?__call=search.getResults&_format=json&_marker=0&api_version=4&ctx=web6dot0&p=1&n=${limit}&q=${encodeURIComponent(
      query
    )}`;

    const res = await fetchWithTimeout(url, {
      headers: { "User-Agent": USER_AGENT },
      timeoutMs: 8000,
    });

    if (!res.ok) return [];
    const text = await res.text();
    const data = JSON.parse(text);
    const results = data.results || [];

    const songs: UnifiedSong[] = [];

    for (const item of results) {
      const encryptedMediaUrl = item.more_info?.encrypted_media_url;
      let streamUrl = "";

      if (encryptedMediaUrl) {
        try {
          const authRes = await fetchWithTimeout(
            `https://www.jiosaavn.com/api.php?__call=song.generateAuthToken&url=${encodeURIComponent(
              encryptedMediaUrl
            )}&bitrate=128&api_version=4&_format=json&ctx=web6dot0`,
            { headers: { "User-Agent": USER_AGENT }, timeoutMs: 4000 }
          );
          if (authRes.ok) {
            const authData = (await authRes.json()) as { auth_url?: string };
            streamUrl = authData.auth_url || "";
          }
        } catch {
          // Token resolution optional
        }
      }

      const artwork = (item.image || "")
        .replace("150x150", "500x500")
        .replace("50x50", "500x500") || DEFAULT_COVER;

      const duration = parseInt(item.more_info?.duration || "210", 10) || 210;

      songs.push({
        id: `saavn_${item.id}`,
        title: cleanHtmlEntities(item.title || item.song || "Unknown Song"),
        artist: cleanHtmlEntities(item.more_info?.singers || item.more_info?.music || "Various Artists"),
        album: cleanHtmlEntities(item.more_info?.album || item.album || "Single"),
        artwork,
        duration,
        language: item.language || "Hindi",
        releaseYear: item.year ? parseInt(item.year, 10) : new Date().getFullYear(),
        previewUrl: streamUrl,
        streamUrl: streamUrl || `https://www.jiosaavn.com/song/${item.perma_url}/${item.id}`,
        provider: "jiosaavn",
        externalUrl: item.perma_url ? `https://www.jiosaavn.com/song/${item.perma_url}` : undefined,
      });
    }

    return songs;
  } catch (err) {
    console.warn("[JioSaavn] Search failed:", err);
    return [];
  }
}
