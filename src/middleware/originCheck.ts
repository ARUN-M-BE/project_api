import type { Request, Response, NextFunction } from "express";
import { getCoreEnv } from "../config/core-env.js";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

// Public endpoints that external webhooks or browsers hit without CSRF token
const CSRF_EXEMPT_PATHS = [
  "/music/api/security/csp-report",
  "/music/api/integrations/whatsapp/webhook",
  "/arun/api/webhooks/resend",
  "/arun/api/contact",
  "/arun/api/consent",
  "/arun/consent",
  "/arun/api/analytics/pageview",
  "/arun/analytics/pageview",
];

export function originCheckMiddleware(req: Request, res: Response, next: NextFunction) {
  if (!MUTATING_METHODS.has(req.method)) {
    return next();
  }

  // Exempt webhooks / public forms
  const urlPath = req.baseUrl + req.path;
  if (CSRF_EXEMPT_PATHS.some((exempt) => urlPath.includes(exempt))) {
    return next();
  }

  const origin = req.header("origin");
  const requestedWith = req.header("x-requested-with");
  const authHeader = req.header("authorization");

  // Server-to-server or API key requests with Bearer token are allowed
  if (authHeader?.startsWith("Bearer ") && !origin) {
    return next();
  }

  const env = getCoreEnv();
  const allowed = new Set(env.ALLOWED_ORIGINS);

  if (origin) {
    const normalized = origin.replace(/\/$/, "");
    const isAllowed =
      allowed.has(normalized) ||
      normalized.endsWith(".vercel.app") ||
      normalized.endsWith(".arun-m.in");

    if (!isAllowed) {
      res.status(403).json({
        success: false,
        error: "Forbidden: Origin not allowed",
      });
      return;
    }
  }

  // For state-changing browser requests, verify X-Requested-With: fetch
  // or content-type application/json
  const contentType = req.header("content-type") || "";
  const isJsonOrMultipart =
    contentType.includes("application/json") ||
    contentType.includes("multipart/form-data") ||
    contentType.includes("application/csp-report");

  if (!requestedWith && !isJsonOrMultipart && !origin) {
    res.status(403).json({
      success: false,
      error: "Forbidden: Missing CSRF protection header (X-Requested-With or valid Origin)",
    });
    return;
  }

  next();
}
