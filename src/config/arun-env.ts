import { z } from "zod";
import { readSecret } from "./secrets.js";

const ArunEnvSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required for Arun module"),
  DATABASE_URL_UNPOOLED: z.string().optional(),
  ADMIN_JWT_SECRET: z.string().default("dev-arun-admin-jwt-secret-min-32-chars-key-1234567890"),
  ADMIN_EMAIL: z.string().email().default("admin@arun-m.in"),
  ADMIN_PASSWORD: z.string().default("ChangeMe123!"),

  // S3 Storage (Neon / AWS)
  AWS_ACCESS_KEY_ID: z.string().optional(),
  AWS_SECRET_ACCESS_KEY: z.string().optional(),
  AWS_ENDPOINT_URL_S3: z.string().optional(),
  AWS_REGION: z.string().default("ap-southeast-1"),
  AWS_S3_BUCKET: z.string().default("arun-media"),

  // Resend, Monkeytype, IPstack
  RESEND_API_KEY: z.string().optional(),
  RESEND_FROM_EMAIL: z.string().default("Arun M <contact@arun-m.in>"),
  RESEND_WEBHOOK_SECRET: z.string().optional(),
  MONKEYTYPE_APE_KEY: z.string().optional(),
  IPSTACK_API_KEY: z.string().optional(),
  UPSTASH_REDIS_REST_URL: z.string().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional(),
});

let parsedArunEnv: z.infer<typeof ArunEnvSchema> | null = null;

export function getArunEnv() {
  if (!parsedArunEnv) {
    parsedArunEnv = ArunEnvSchema.parse({
      DATABASE_URL: readSecret("DATABASE_URL") || process.env.DATABASE_URL || "postgresql://postgres:postgres@localhost:5432/arun",
      DATABASE_URL_UNPOOLED: readSecret("DATABASE_URL_UNPOOLED") || process.env.DATABASE_URL_UNPOOLED,
      ADMIN_JWT_SECRET: readSecret("ADMIN_JWT_SECRET") || readSecret("AUTH_SECRET") || process.env.ADMIN_JWT_SECRET || process.env.AUTH_SECRET || "dev-arun-admin-jwt-secret-min-32-chars-key-1234567890",
      ADMIN_EMAIL: process.env.ADMIN_EMAIL || "admin@arun-m.in",
      ADMIN_PASSWORD: readSecret("ADMIN_PASSWORD") || process.env.ADMIN_PASSWORD || "ChangeMe123!",
      AWS_ACCESS_KEY_ID: process.env.AWS_ACCESS_KEY_ID,
      AWS_SECRET_ACCESS_KEY: readSecret("AWS_SECRET_ACCESS_KEY") || process.env.AWS_SECRET_ACCESS_KEY,
      AWS_ENDPOINT_URL_S3: process.env.AWS_ENDPOINT_URL_S3,
      AWS_REGION: process.env.AWS_REGION || "ap-southeast-1",
      AWS_S3_BUCKET: process.env.AWS_S3_BUCKET || "arun-media",
      RESEND_API_KEY: readSecret("RESEND_API_KEY") || process.env.RESEND_API_KEY,
      RESEND_FROM_EMAIL: process.env.RESEND_FROM_EMAIL || "Arun M <contact@arun-m.in>",
      RESEND_WEBHOOK_SECRET: readSecret("RESEND_WEBHOOK_SECRET") || process.env.RESEND_WEBHOOK_SECRET,
      MONKEYTYPE_APE_KEY: readSecret("MONKEYTYPE_APE_KEY") || process.env.MONKEYTYPE_APE_KEY,
      IPSTACK_API_KEY: readSecret("IPSTACK_API_KEY") || process.env.IPSTACK_API_KEY,
      UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL,
      UPSTASH_REDIS_REST_TOKEN: readSecret("UPSTASH_REDIS_REST_TOKEN") || process.env.UPSTASH_REDIS_REST_TOKEN,
    });
  }
  return parsedArunEnv;
}
