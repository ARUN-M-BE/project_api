import type { Request, Response } from "express";
import { createApp } from "../src/app.js";

let appInstance: ReturnType<typeof createApp> | null = null;
let initError: Error | null = null;

function getApp() {
  if (initError) throw initError;
  if (!appInstance) {
    try {
      appInstance = createApp();
    } catch (err) {
      initError = err instanceof Error ? err : new Error(String(err));
      console.error("[Vercel] Error initializing Express app:", initError);
      throw initError;
    }
  }
  return appInstance;
}

export default async function handler(req: Request, res: Response) {
  try {
    const app = getApp();
    return app(req, res);
  } catch (err: unknown) {
    const error = err instanceof Error ? err : new Error(String(err));
    console.error("[Vercel] Serverless invocation error:", error);
    res.status(500).json({
      success: false,
      error: "FUNCTION_INVOCATION_FAILED",
      message: error.message,
      stack: process.env.NODE_ENV !== "production" ? error.stack : undefined,
    });
  }
}

export { getApp };

