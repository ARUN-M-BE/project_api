import { arunDb } from "../db/client.js";
import { sql } from "drizzle-orm";
import { getArunEnv } from "../../../config/arun-env.js";

export async function checkArunHealth(): Promise<{
  status: "ok" | "degraded";
  database: "connected" | "disconnected";
  latencyMs?: number;
  error?: string;
  integrations: {
    postgres: boolean;
    imagekit: boolean;
    resend: boolean;
    monkeytype: boolean;
    ipstack: boolean;
  };
}> {
  const env = getArunEnv();
  const start = Date.now();
  let dbStatus: "connected" | "disconnected" = "disconnected";
  let latency: number | undefined;
  let dbError: string | undefined;

  try {
    await arunDb.execute(sql`SELECT 1`);
    dbStatus = "connected";
    latency = Date.now() - start;
  } catch (err) {
    dbError = err instanceof Error ? err.message : String(err);
  }

  return {
    status: dbStatus === "connected" ? "ok" : "degraded",
    database: dbStatus,
    latencyMs: latency,
    error: dbError,
    integrations: {
      postgres: dbStatus === "connected",
      imagekit: Boolean(env.IMAGEKIT_PUBLIC_KEY && env.IMAGEKIT_PRIVATE_KEY),
      resend: Boolean(env.RESEND_API_KEY),
      monkeytype: Boolean(env.MONKEYTYPE_APE_KEY),
      ipstack: Boolean(env.IPSTACK_API_KEY),
    },
  };
}
