import type { Request, Response } from "express";

let app: any = null;

export default async function handler(req: Request, res: Response) {
  try {
    if (!app) {
      const { createApp } = await import("../src/app.js");
      app = createApp();
    }

    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const done = () => {
        if (!settled) {
          settled = true;
          resolve();
        }
      };

      res.on("finish", done);
      res.on("close", done);
      res.on("error", (err) => {
        if (!settled) {
          settled = true;
          reject(err);
        }
      });

      app(req, res, (err?: unknown) => {
        if (err && !settled) {
          settled = true;
          reject(err);
        } else {
          done();
        }
      });
    });
  } catch (err: unknown) {
    const error = err instanceof Error ? err : new Error(String(err));
    console.error("[Vercel Invocation Error]:", error);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json");
      res.end(
        JSON.stringify({
          success: false,
          error: "FUNCTION_INVOCATION_FAILED",
          message: error.message,
          stack: error.stack,
        })
      );
    }
  }
}



