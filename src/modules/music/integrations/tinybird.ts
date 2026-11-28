import { getMusicEnv } from "../../../config/music-env.js";
import { connectMongo, AnalyticsEvent } from "../models/index.js";
import { fetchWithTimeout } from "../../../lib/http.js";

export interface TrackPlayInput {
  songId: string;
  name?: string;
  actorId?: string;
  language?: string;
  provider?: string;
}

export async function trackPlayTelemetry(input: TrackPlayInput): Promise<void> {
  const env = getMusicEnv();

  // Try Tinybird if configured
  if (env.TINYBIRD_TOKEN) {
    try {
      const url = `${env.TINYBIRD_HOST.replace(/\/$/, "")}/v0/events?name=music_plays`;
      const body = {
        event: "song_play",
        ts: new Date().toISOString(),
        actor_id: input.actorId || "",
        song_id: input.songId,
        language: input.language || "",
        provider: input.provider || "local",
      };

      const res = await fetchWithTimeout(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.TINYBIRD_TOKEN}`,
          "Content-Type": "application/x-ndjson",
        },
        body: `${JSON.stringify(body)}\n`,
        timeoutMs: 4000,
      });

      if (res.ok) return;
    } catch {
      // Fallback to local MongoDB
    }
  }

  // Fallback: save to MongoDB AnalyticsEvent
  try {
    await connectMongo();
    await AnalyticsEvent.create({
      name: "song_play",
      actorId: input.actorId || "",
      songId: input.songId,
      language: input.language || "",
      provider: input.provider || "local",
      meta: { songName: input.name },
    });
  } catch (err) {
    console.warn("[trackPlayTelemetry] Failed to store play event:", err);
  }
}
