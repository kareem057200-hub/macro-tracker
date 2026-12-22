import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PositiveTtlCache } from '../src/lib/positive-ttl-cache.ts';

test('positive cache refuses inactive values and expires active values', () => {
  const cache = new PositiveTtlCache(60_000);
  cache.set('user-a', { active: false }, 100);
  assert.equal(cache.get('user-a', 101), undefined);
  cache.set('user-a', { active: true }, 100);
  assert.deepEqual(cache.get('user-a', 60_099), { active: true });
  assert.equal(cache.get('user-a', 60_100), undefined);
});

test('positive cache supports immediate invalidation and bounded growth', () => {
  const cache = new PositiveTtlCache(60_000, 2);
  cache.set('a', { active: true }, 1);
  cache.set('b', { active: true }, 2);
  cache.set('c', { active: true }, 3);
  assert.equal(cache.get('a', 3), undefined);
  assert.deepEqual(cache.get('b', 3), { active: true });
  cache.delete('b');
  assert.equal(cache.get('b', 3), undefined);
});
