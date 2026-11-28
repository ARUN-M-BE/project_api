import { z } from "zod";
import { readSecret } from "./secrets.js";

const MusicEnvSchema = z.object({
  MONGODB_URI: z.string().min(1, "MONGODB_URI is required for Music module"),
  SESSION_SECRET: z.string().default("dev-music-session-secret-change-in-prod-at-least-32-chars"),
  SESSION_VERSION: z.string().default("1"),
  SESSION_TTL_SECONDS: z.coerce.number().default(604800), // 7 days
  ALLOW_GUEST_SESSIONS: z.boolean().default(true),
  ADMIN_EMAILS: z.array(z.string()).default([]),

  // Clerk Auth (replaces Firebase)
  CLERK_SECRET_KEY: z.string().optional(),
  CLERK_PUBLISHABLE_KEY: z.string().optional(),
  CLERK_JWT_KEY: z.string().optional(),

  // ImageKit
  IMAGEKIT_PUBLIC_KEY: z.string().optional(),
  IMAGEKIT_PRIVATE_KEY: z.string().optional(),
  IMAGEKIT_URL_ENDPOINT: z.string().optional(),

  // Redis & Telemetry
  UPSTASH_REDIS_REST_URL: z.string().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional(),
  TINYBIRD_TOKEN: z.string().optional(),
  TINYBIRD_HOST: z.string().default("https://api.tinybird.co"),
  RESEND_API_KEY: z.string().optional(),
  RESEND_FROM: z.string().default("Good Music <notifications@arun-m.in>"),
  EVOLUTION_API_URL: z.string().optional(),
  EVOLUTION_API_KEY: z.string().optional(),
  EVOLUTION_INSTANCE: z.string().optional(),
});

let parsedMusicEnv: z.infer<typeof MusicEnvSchema> | null = null;

export function getMusicEnv() {
  if (!parsedMusicEnv) {
    const rawEmails =
      readSecret("ADMIN_EMAILS") ||
      process.env.ADMIN_EMAILS ||
      readSecret("ADMIN_EMAIL") ||
      process.env.ADMIN_EMAIL ||
      "";
    const adminEmailsList = rawEmails
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);

    const allowGuest = process.env.ALLOW_GUEST_SESSIONS !== "false";

    parsedMusicEnv = MusicEnvSchema.parse({
      MONGODB_URI:
        readSecret("MONGODB_URI") ||
        process.env.MONGODB_URI ||
        "mongodb://127.0.0.1:27017/music",
      SESSION_SECRET:
        readSecret("AUTH_SECRET") ||
        readSecret("SESSION_SECRET") ||
        process.env.AUTH_SECRET ||
        process.env.SESSION_SECRET ||
        "dev-music-session-secret-change-in-prod-at-least-32-chars",
      SESSION_VERSION: process.env.SESSION_VERSION || "1",
      SESSION_TTL_SECONDS: process.env.SESSION_TTL_SECONDS || 604800,
      ALLOW_GUEST_SESSIONS: allowGuest,
      ADMIN_EMAILS: adminEmailsList,
      CLERK_SECRET_KEY:
        readSecret("CLERK_SECRET_KEY") || process.env.CLERK_SECRET_KEY,
      CLERK_PUBLISHABLE_KEY:
        process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ||
        process.env.CLERK_PUBLISHABLE_KEY,
      CLERK_JWT_KEY:
        readSecret("CLERK_JWT_KEY") || process.env.CLERK_JWT_KEY,
      IMAGEKIT_PUBLIC_KEY:
        process.env.NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY ||
        process.env.IMAGEKIT_PUBLIC_KEY,
      IMAGEKIT_PRIVATE_KEY:
        readSecret("IMAGEKIT_PRIVATE_KEY") || process.env.IMAGEKIT_PRIVATE_KEY,
      IMAGEKIT_URL_ENDPOINT:
        process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT ||
        process.env.IMAGEKIT_URL_ENDPOINT,
      UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL,
      UPSTASH_REDIS_REST_TOKEN:
        readSecret("UPSTASH_REDIS_REST_TOKEN") || process.env.UPSTASH_REDIS_REST_TOKEN,
      TINYBIRD_TOKEN:
        readSecret("TINYBIRD_TOKEN") || process.env.TINYBIRD_TOKEN,
      TINYBIRD_HOST:
        process.env.TINYBIRD_HOST || process.env.TINYBIRD_URL || "https://api.tinybird.co",
      RESEND_API_KEY:
        readSecret("RESEND_API_KEY") || process.env.RESEND_API_KEY,
      RESEND_FROM: process.env.RESEND_FROM || "Good Music <notifications@arun-m.in>",
      EVOLUTION_API_URL: process.env.EVOLUTION_API_URL,
      EVOLUTION_API_KEY:
        readSecret("EVOLUTION_API_KEY") || process.env.EVOLUTION_API_KEY,
      EVOLUTION_INSTANCE: process.env.EVOLUTION_INSTANCE,
    });
  }
  return parsedMusicEnv;
}
