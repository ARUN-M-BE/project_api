import { waitUntil as vercelWaitUntil } from "@vercel/functions";

/**
 * Execute background tasks safely across both Vercel Serverless and Node containers.
 */
export function safeWaitUntil(promise: Promise<unknown>): void {
  try {
    vercelWaitUntil(promise);
  } catch {
    // If not running inside Vercel, attach a catch handler so unhandled rejections do not crash the process
    promise.catch((err) => {
      console.error("[safeWaitUntil] Background task error:", err);
    });
  }
}
