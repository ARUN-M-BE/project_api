import type { Request, Response } from "express";
import { createApp } from "../src/app.js";

let app: ReturnType<typeof createApp> | null = null;
let initError: Error | null = null;

try {
  app = createApp();
} catch (err) {
  initError = err instanceof Error ? err : new Error(String(err));
  console.error("[Vercel Cold Start Error]:", initError);
}

export default function handler(req: Request, res: Response) {
  if (initError || !app) {
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({
        success: false,
        error: "INITIALIZATION_FAILED",
        message: initError ? initError.message : "App failed to initialize",
      })
    );
    return;
  }

  return app(req, res);
}


