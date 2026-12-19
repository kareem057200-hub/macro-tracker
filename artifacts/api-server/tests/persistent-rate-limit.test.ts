import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  hashRateLimitKey,
  isPersistentRateLimited,
  pruneExpiredRateLimits,
  type BarcodeRateLimitStore,
} from '../src/lib/barcode-rate-limit';

function createStore() {
  const hits = new Map<string, number>();
  let pruneCalls = 0;
  const store: BarcodeRateLimitStore = {
    increment: async (key, start, maxHits) => {
      const composite = `${key}:${start.getTime()}`;
      const count = Math.min(maxHits, (hits.get(composite) ?? 0) + 1);
      hits.set(composite, count);
      return count;
    },
    prune: async () => { pruneCalls += 1; },
  };
  return { store, hits, get pruneCalls() { return pruneCalls; } };
}

test('persistent limits are independent by key and fixed time window', async () => {
  const { store, hits } = createStore();
  const now = 1_800_000_000_000;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    assert.equal(await isPersistentRateLimited(store, 'coupon-account:user-a', 900_000, 3, now), false);
  }
  assert.equal(await isPersistentRateLimited(store, 'coupon-account:user-a', 900_000, 3, now), true);
  assert.equal(await isPersistentRateLimited(store, 'coupon-account:user-b', 900_000, 3, now), false);
  assert.equal(await isPersistentRateLimited(store, 'coupon-account:user-a', 900_000, 3, now + 900_000), false);
  assert.equal(hits.size, 3);
});

test('request checks do not trigger pruning; scheduled maintenance does', async () => {
  const setup = createStore();
  await isPersistentRateLimited(setup.store, 'coupon-ip:hash', 900_000, 30, 1_800_000_000_000);
  assert.equal(setup.pruneCalls, 0);
  await pruneExpiredRateLimits(setup.store, 1_800_000_000_000);
  assert.equal(setup.pruneCalls, 1);
});

test('production address hashing fails closed without a signing secret', () => {
  assert.throws(
    () => hashRateLimitKey('ip:203.0.113.1', '', 'production'),
    /SESSION_SECRET is required/,
  );
  assert.throws(
    () => hashRateLimitKey('ip:203.0.113.1', '', 'unknown'),
    /SESSION_SECRET is required/,
  );
  assert.match(hashRateLimitKey('ip:203.0.113.1', '', 'development'), /^[a-f0-9]{64}$/);
});
