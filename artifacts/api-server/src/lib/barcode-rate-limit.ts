import { createHmac } from "node:crypto";

export const BARCODE_RATE_WINDOW_MS = 5 * 60 * 1000;
export const BARCODE_RATE_LIMIT = 12;
const RATE_LIMIT_RETENTION_MS = 24 * 60 * 60 * 1000;
const PRUNE_INTERVAL_MS = 60 * 60 * 1000;

export type BarcodeRateLimitStore = {
  increment: (clientKey: string, windowStart: Date) => Promise<number>;
  prune: (olderThan: Date) => Promise<void>;
};

let lastPrunedAt = 0;

export function hashClientAddress(address: string): string {
  const key = process.env.SESSION_SECRET || "macro-barcode-rate-limit";
  return createHmac("sha256", key).update(address).digest("hex");
}

export async function isBarcodeRateLimited(
  store: BarcodeRateLimitStore,
  address: string,
  nowMs = Date.now(),
): Promise<boolean> {
  if (nowMs - lastPrunedAt >= PRUNE_INTERVAL_MS) {
    await store.prune(new Date(nowMs - RATE_LIMIT_RETENTION_MS));
    lastPrunedAt = nowMs;
  }
  const windowStartMs = Math.floor(nowMs / BARCODE_RATE_WINDOW_MS) * BARCODE_RATE_WINDOW_MS;
  const count = await store.increment(hashClientAddress(address), new Date(windowStartMs));
  return count > BARCODE_RATE_LIMIT;
}
