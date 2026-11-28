import type { Request, Response, NextFunction } from "express";
import { verifySessionToken, SESSION_COOKIE_NAME, type SessionPayload } from "./session.js";

export interface AuthenticatedMusicRequest extends Request {
  session?: SessionPayload;
}

export async function optionalMusicAuth(req: Request, res: Response, next: NextFunction) {
  const token =
    req.cookies?.[SESSION_COOKIE_NAME] ||
    req.header("authorization")?.replace(/^Bearer\s+/i, "");

  if (token) {
    const result = await verifySessionToken(token);
    if (result.valid) {
      (req as AuthenticatedMusicRequest).session = result.payload;
    }
  }
  next();
}

export async function requireMusicAuth(req: Request, res: Response, next: NextFunction) {
  const token =
    req.cookies?.[SESSION_COOKIE_NAME] ||
    req.header("authorization")?.replace(/^Bearer\s+/i, "");

  if (!token) {
    res.status(401).json({ success: false, error: "Unauthorized: Missing session token" });
    return;
  }

  const result = await verifySessionToken(token);
  if (!result.valid) {
    res.status(401).json({ success: false, error: `Unauthorized: ${result.reason}` });
    return;
  }

  (req as AuthenticatedMusicRequest).session = result.payload;
  next();
}

export async function requireMusicAdmin(req: Request, res: Response, next: NextFunction) {
  await requireMusicAuth(req, res, () => {
    const session = (req as AuthenticatedMusicRequest).session;
    if (!session || (session.role !== "admin" && session.role !== "superadmin")) {
      res.status(403).json({ success: false, error: "Forbidden: Admin access required" });
      return;
    }
    next();
  });
}
