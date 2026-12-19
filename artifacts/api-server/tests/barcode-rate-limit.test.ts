import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BARCODE_RATE_LIMIT,
  BARCODE_RATE_WINDOW_MS,
  hashClientAddress,
  isBarcodeRateLimited,
  type BarcodeRateLimitStore,
} from "../src/lib/barcode-rate-limit";

function makeStore(rows = new Map<string, number>()) {
  const store: BarcodeRateLimitStore = {
    increment: async (clientKey, windowStart, maxHits) => {
      const key = `${clientKey}:${windowStart.getTime()}`;
      const count = Math.min(maxHits, (rows.get(key) ?? 0) + 1);
      rows.set(key, count);
      return count;
    },
    prune: async (olderThan) => {
      for (const key of rows.keys()) {
        if (Number(key.slice(key.lastIndexOf(":") + 1)) < olderThan.getTime()) rows.delete(key);
      }
    },
  };
  return { store, rows };
}

test("barcode address keys are keyed hashes, not stored network addresses", () => {
  const key = hashClientAddress("203.0.113.15");
  assert.match(key, /^[a-f0-9]{64}$/);
  assert.notEqual(key, "203.0.113.15");
  assert.equal(hashClientAddress("203.0.113.15"), key);
});

test("persistent counters block request 13 and survive a fresh limiter adapter", async () => {
  const rows = new Map<string, number>();
  const firstProcessStore = makeStore(rows).store;
  const secondProcessStore = makeStore(rows).store;
  const now = 1_800_000_000_000;
  for (let i = 0; i < BARCODE_RATE_LIMIT - 6; i++) {
    assert.equal(await isBarcodeRateLimited(firstProcessStore, "203.0.113.15", now), false);
  }
  for (let i = 0; i < 6; i++) {
    assert.equal(await isBarcodeRateLimited(secondProcessStore, "203.0.113.15", now), false);
  }
  assert.equal(await isBarcodeRateLimited(secondProcessStore, "203.0.113.15", now), true);
  assert.equal(await isBarcodeRateLimited(secondProcessStore, "203.0.113.16", now), false);
  assert.equal(
    await isBarcodeRateLimited(secondProcessStore, "203.0.113.15", now + BARCODE_RATE_WINDOW_MS),
    false,
  );
});
