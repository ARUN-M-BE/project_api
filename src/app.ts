import express, { type Express, type Request, type Response } from "express";
import path from "node:path";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { requestIdMiddleware } from "./middleware/requestId.js";
import { createCorsMiddleware } from "./middleware/cors.js";
import { originCheckMiddleware } from "./middleware/originCheck.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { notFoundHandler } from "./middleware/notFound.js";
import { dashboardRouter } from "./dashboard/router.js";
import { musicRouter } from "./modules/music/routes.js";
import { arunRouter } from "./modules/arun/routes.js";
import { checkMusicHealth } from "./modules/music/services/health.service.js";
import { checkArunHealth } from "./modules/arun/services/health.service.js";

export function createApp(): Express {
  const app = express();

  // Trust proxy for Vercel and Render edge layers
  app.set("trust proxy", 1);

  // Security headers with helmet
  const helmetMiddleware = typeof helmet === "function" ? helmet : (helmet as any)?.default;
  if (helmetMiddleware) {
    app.use(
      helmetMiddleware({
        contentSecurityPolicy: false, // Managed per-module or client
        crossOriginResourcePolicy: { policy: "cross-origin" },
      })
    );
  }

  // CORS and CSRF protections
  app.use(createCorsMiddleware());
  const cookieMiddleware = typeof cookieParser === "function" ? cookieParser : (cookieParser as any)?.default;
  if (cookieMiddleware) {
    app.use(cookieMiddleware());
  } else {
    app.use(cookieParser());
  }
  app.use(requestIdMiddleware);

  // Body parser with 4MB limit (Vercel cap is 4.5MB)
  app.use(
    express.json({
      limit: "4mb",
      type: ["application/json", "application/csp-report", "application/reports+json"],
    })
  );
  app.use(express.urlencoded({ extended: true, limit: "4mb" }));

  // Static assets for dashboard custom CSS
  app.use(express.static(path.resolve(process.cwd(), "public")));

  // CSRF verification on mutating methods
  app.use(originCheckMiddleware);

  // Mount Dashboard on / and /dashboard
  app.use(dashboardRouter);

  // Top-level Health check (bulkhead reporting)
  app.get("/health", async (req: Request, res: Response) => {
    let musicOk = false;
    let arunOk = false;
    let musicError: string | null = null;
    let arunError: string | null = null;

    try {
      const mStatus = await checkMusicHealth();
      musicOk = mStatus.status === "ok";
      if (!musicOk) musicError = mStatus.error ?? "Music database unhealthy";
    } catch (err) {
      musicError = err instanceof Error ? err.message : String(err);
    }

    try {
      const aStatus = await checkArunHealth();
      arunOk = aStatus.status === "ok";
      if (!arunOk) arunError = aStatus.error ?? "Arun database unhealthy";
    } catch (err) {
      arunError = err instanceof Error ? err.message : String(err);
    }

    const overall = musicOk && arunOk ? "ok" : "degraded";

    res.status(overall === "ok" ? 200 : 200).json({
      status: overall,
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      version: "1.0.0",
      region: process.env.VERCEL_REGION || "sin1",
      modules: {
        music: {
          status: musicOk ? "ok" : "degraded",
          error: musicError,
        },
        arun: {
          status: arunOk ? "ok" : "degraded",
          error: arunError,
        },
      },
    });
  });

  // Mount Module Routes (accessible at both /<module>, /<module>/api, and /api/<module>)
  app.use(["/music/api", "/music", "/api/music"], musicRouter);
  app.use(["/arun/api", "/arun", "/api/arun"], arunRouter);

  // 404 and Error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;
