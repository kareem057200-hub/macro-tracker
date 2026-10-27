// Test-only isolation of paid entitlement checks. Production imports are unchanged.
import type { Request, Response, NextFunction } from 'express';

export async function requirePaidAi(_req: Request, _res: Response, next: NextFunction) {
  next();
}
