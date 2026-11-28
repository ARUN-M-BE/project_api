import { z } from "zod";
import dotenv from "dotenv";
import { readSecret } from "./secrets.js";

// Load local .env if available
dotenv.config();

const CoreEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().default(4000),
  ALLOWED_ORIGINS: z
    .string()
    .default(
      "http://localhost:3000,http://localhost:3001,https://music.arun-m.in,https://arun-m.in,https://dev.arun-m.in,https://api.arun-m.in,https://projectapi-ten.vercel.app"
    )
    .transform((val) =>
      val
        .split(",")
        .map((s) => s.trim().replace(/\/$/, ""))
        .filter(Boolean)
    ),
  COOKIE_DOMAIN: z.string().optional(),
  SECRETS_MASTER_KEY: z.string().optional(),
  SECRETS_MASTER_KEY_PREVIOUS: z.string().optional(),
  SECRETS_STRICT: z
    .string()
    .optional()
    .transform((val) => val === "true" || val === "1"),
  REVALIDATE_SECRET: z.string().default("dev-revalidate-secret"),
  ARUN_CLIENT_REVALIDATE_URL: z.string().optional(),
});

let parsedCoreEnv: z.infer<typeof CoreEnvSchema> | null = null;

export function getCoreEnv() {
  if (!parsedCoreEnv) {
    const rawEnv = {
      NODE_ENV: process.env.NODE_ENV,
      PORT: process.env.PORT,
      ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS,
      COOKIE_DOMAIN: process.env.COOKIE_DOMAIN,
      SECRETS_MASTER_KEY: process.env.SECRETS_MASTER_KEY,
      SECRETS_MASTER_KEY_PREVIOUS: process.env.SECRETS_MASTER_KEY_PREVIOUS,
      SECRETS_STRICT: process.env.SECRETS_STRICT,
      REVALIDATE_SECRET: readSecret("REVALIDATE_SECRET") || process.env.REVALIDATE_SECRET,
      ARUN_CLIENT_REVALIDATE_URL: process.env.ARUN_CLIENT_REVALIDATE_URL,
    };
    parsedCoreEnv = CoreEnvSchema.parse(rawEnv);
  }
  return parsedCoreEnv;
}
