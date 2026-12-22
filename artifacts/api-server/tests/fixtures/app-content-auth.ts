import type { Request, Response, NextFunction } from "express";
// Test harness only: never included in the application build.
export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.headers["x-test-admin"] !== "yes") {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}
