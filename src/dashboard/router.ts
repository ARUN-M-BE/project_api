import { Router, type Request, type Response } from "express";
import { renderDashboardHtml } from "./html.js";
import { getCoreEnv } from "../config/core-env.js";
import { getSecretsDiagnostics } from "../config/secrets.js";

export const dashboardRouter = Router();

dashboardRouter.get(["/", "/dashboard", "/api", "/api/dashboard"], (req: Request, res: Response) => {
  const env = getCoreEnv();
  const memory = process.memoryUsage();
  const secretsDiag = getSecretsDiagnostics();

  const html = renderDashboardHtml({
    nodeEnv: env.NODE_ENV,
    uptime: process.uptime(),
    memoryMb: Math.round(memory.heapUsed / 1024 / 1024),
    nodeVersion: process.version,
    musicStatus: "ready",
    arunStatus: "ready",
    secretsStatus: {
      masterKey: secretsDiag.masterKeyConfigured,
      strict: secretsDiag.strictMode,
      keyId: secretsDiag.activeKeyId,
    },
    allowedOrigins: env.ALLOWED_ORIGINS,
  });

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.send(html);
});
