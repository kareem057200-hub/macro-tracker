import type { NextFunction, Request, Response } from "express";

/**
 * Account snapshots are private, user-specific data. Ignore conditional cache
 * validators so an intermediary cannot turn a valid sync read into a bodyless
 * 304 response that the mobile client cannot consume.
 */
export function preventAccountSyncCaching(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  res.setHeader("Cache-Control", "private, no-store");
  if (req.method === "GET") {
    delete req.headers["if-none-match"];
    delete req.headers["if-modified-since"];
  }
  next();
}
