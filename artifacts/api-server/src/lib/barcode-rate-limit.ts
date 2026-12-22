import { createHmac } from "node:crypto";

export const BARCODE_RATE_WINDOW_MS = 5 * 60 * 1000;
export const BARCODE_RATE_LIMIT = 12;
export const RATE_LIMIT_RETENTION_MS = 24 * 60 * 60 * 1000;
export const RATE_LIMIT_PRUNE_INTERVAL_MS = 60 * 60 * 1000;

export type BarcodeRateLimitStore = {
  increment: (clientKey: string, windowStart: Date, maxHits: number) => Promise<number>;
  prune: (olderThan: Date) => Promise<void>;
};

export function hashRateLimitKey(
  value: string,
  secret = process.env.SESSION_SECRET,
  nodeEnv = process.env.NODE_ENV,
): string {
  if (!secret && nodeEnv !== "development" && nodeEnv !== "test") {
    throw new Error("SESSION_SECRET is required for rate-limit hashing outside local development");
  }
  return createHmac("sha256", secret || "macro-rate-limit-development-only").update(value).digest("hex");
}

export function hashClientAddress(address: string): string {
  return hashRateLimitKey(`barcode-ip:${address}`);
}

export async function isPersistentRateLimited(
  store: BarcodeRateLimitStore,
  key: string,
  windowMs: number,
  limit: number,
  nowMs = Date.now(),
): Promise<boolean> {
  const windowStartMs = Math.floor(nowMs / windowMs) * windowMs;
  const count = await store.increment(key, new Date(windowStartMs), limit + 1);
  return count > limit;
}

export async function isBarcodeRateLimited(
  store: BarcodeRateLimitStore,
  address: string,
  nowMs = Date.now(),
): Promise<boolean> {
  return isPersistentRateLimited(store, hashClientAddress(address), BARCODE_RATE_WINDOW_MS, BARCODE_RATE_LIMIT, nowMs);
}

export async function pruneExpiredRateLimits(
  store: BarcodeRateLimitStore,
  nowMs = Date.now(),
): Promise<void> {
  await store.prune(new Date(nowMs - RATE_LIMIT_RETENTION_MS));
}
