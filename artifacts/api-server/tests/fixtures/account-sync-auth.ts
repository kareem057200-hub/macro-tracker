import type { Request } from "express";

export function getAuth(req: Request) {
  return { userId: req.header("x-test-user") ?? null };
}
