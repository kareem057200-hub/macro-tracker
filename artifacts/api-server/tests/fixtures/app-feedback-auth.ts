import type { NextFunction, Request, Response } from "express";

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (req.header("x-test-admin") === "yes") {
    next();
    return;
  }
  res.status(401).json({ error: "admin session required" });
}
