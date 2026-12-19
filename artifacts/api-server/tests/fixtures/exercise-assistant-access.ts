import type { Request, Response, NextFunction } from 'express';
// Only used by the isolated test bundle. The real route uses requirePaidAi.
export function requirePaidAi(req: Request, res: Response, next: NextFunction) {
  const status = req.header('x-test-access');
  if (status !== 'active') {
    res.status(status === 'inactive' ? 402 : status === 'unavailable' ? 503 : 401).json({ error: 'Test access denied' });
    return;
  }
  next();
}
