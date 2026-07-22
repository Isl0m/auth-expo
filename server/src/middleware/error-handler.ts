import type { NextFunction, Request, Response } from "express";

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  console.error("request failed:", err);
  if (res.headersSent) return;
  res.status(500).json({ error: "Internal server error." });
}
