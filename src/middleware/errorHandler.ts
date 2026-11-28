import type { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import { SecretsError } from "../config/secrets.js";

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  next: NextFunction
) {
  const reqId = (req as Request & { id?: string }).id;

  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      error: "Validation failed",
      issues: err.errors.map((e) => ({
        path: e.path.join("."),
        message: e.message,
      })),
      requestId: reqId,
    });
    return;
  }

  if (err instanceof SecretsError) {
    console.error(`[SecretsError] Variable: ${err.variable} - ${err.message}`);
    res.status(500).json({
      success: false,
      error: "Internal security configuration error",
      requestId: reqId,
    });
    return;
  }

  const status = typeof (err as { status?: number })?.status === "number"
    ? (err as { status: number }).status
    : 500;

  const message = err instanceof Error ? err.message : "Internal server error";

  // Check for body limit 413
  if ((err as { type?: string }).type === "entity.too.large") {
    res.status(413).json({
      success: false,
      error: "Payload too large. Maximum request size is 4MB.",
      requestId: reqId,
    });
    return;
  }

  // In production, do not leak internal stack traces
  const isDev = process.env.NODE_ENV !== "production";
  if (status >= 500) {
    console.error(`[Error] ${req.method} ${req.originalUrl} - ${message}`, err);
  }

  res.status(status).json({
    success: false,
    error: status >= 500 && !isDev ? "Internal server error" : message,
    requestId: reqId,
  });
}
