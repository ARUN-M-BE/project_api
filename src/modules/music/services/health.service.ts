import { connectMongo } from "../models/index.js";
import { getMusicEnv } from "../../../config/music-env.js";

export async function checkMusicHealth(): Promise<{
  status: "ok" | "degraded";
  database: "connected" | "disconnected";
  latencyMs?: number;
  error?: string;
  integrations: {
    clerk: boolean;
    imagekit: boolean;
    tinybird: boolean;
    resend: boolean;
  };
}> {
  const env = getMusicEnv();
  const start = Date.now();
  let dbStatus: "connected" | "disconnected" = "disconnected";
  let latency: number | undefined;
  let dbError: string | undefined;

  try {
    const checkPromise = connectMongo().then((m) => {
      if (m.connection.readyState === 1) {
        dbStatus = "connected";
        latency = Date.now() - start;
      }
    });

    // Timeout DB ping after 1200ms so health checks are ultra-fast
    await Promise.race([
      checkPromise,
      new Promise((_, reject) => setTimeout(() => reject(new Error("Database check timeout")), 1200)),
    ]);
  } catch (err) {
    dbError = err instanceof Error ? err.message : String(err);
  }

  const isConnected = (dbStatus as string) === "connected";

  return {
    status: isConnected ? "ok" : "degraded",
    database: dbStatus,
    latencyMs: latency,
    error: dbError,
    integrations: {
      clerk: Boolean(env.CLERK_SECRET_KEY || env.CLERK_PUBLISHABLE_KEY),
      imagekit: Boolean(env.IMAGEKIT_PUBLIC_KEY && env.IMAGEKIT_PRIVATE_KEY),
      tinybird: Boolean(env.TINYBIRD_TOKEN),
      resend: Boolean(env.RESEND_API_KEY),
    },
  };
}
