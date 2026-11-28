import cors from "cors";
import { getCoreEnv } from "../config/core-env.js";

export function createCorsMiddleware() {
  const env = getCoreEnv();
  const allowedOrigins = new Set(env.ALLOWED_ORIGINS);
  const corsFn = typeof cors === "function" ? cors : (cors as any)?.default;

  return corsFn({
    origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
      // Allow requests with no origin (like mobile apps, curl, server-to-server)
      if (!origin) return callback(null, true);
      const normalizedOrigin = origin.replace(/\/$/, "");
      if (
        allowedOrigins.has(normalizedOrigin) ||
        normalizedOrigin.endsWith(".vercel.app") ||
        normalizedOrigin.endsWith(".arun-m.in")
      ) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    maxAge: 600, // Preflight cache 10 minutes
    methods: ["GET", "HEAD", "PUT", "PATCH", "POST", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-Requested-With",
      "X-Request-Id",
      "x-revalidate-secret",
    ],
  });
}
