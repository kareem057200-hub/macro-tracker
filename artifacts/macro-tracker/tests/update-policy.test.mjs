import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canCheck, foregroundCheckDue, isDeferred, isProminent, installPrompt, shouldAutoFetch, MIN_CHECK_INTERVAL_MS } from '../lib/update-policy.ts';

test('no checks when unsupported, busy, downloading or ready', () => {
  assert.equal(canCheck('idle', false, true), true);
  assert.equal(canCheck('idle', false, false), false);
  assert.equal(canCheck('idle', true, true), false);
  assert.equal(canCheck('downloading', false, true), false);
  assert.equal(canCheck('ready', false, true), false);
  assert.equal(canCheck('available', false, true), true);
});
test('only automatic supported checks fetch updates without a download already in progress', () => {
  assert.equal(shouldAutoFetch(false, 'idle', true), true);
  assert.equal(shouldAutoFetch(true, 'idle', true), false);
  assert.equal(shouldAutoFetch(false, 'idle', false), false);
  assert.equal(shouldAutoFetch(false, 'downloading', true), false);
  assert.equal(shouldAutoFetch(false, 'ready', true), false);
});
test('foreground re-check throttled to the interval', () => {
  assert.equal(foregroundCheckDue(1000, 0), false);
  assert.equal(foregroundCheckDue(MIN_CHECK_INTERVAL_MS + 1, 0), true);
});
test('defer hides only the same update on automatic checks', () => {
  assert.equal(isDeferred(false, 'u1', 'u1'), true);
  assert.equal(isDeferred(true, 'u1', 'u1'), false);
  assert.equal(isDeferred(false, 'u1', 'u2'), false);
  assert.equal(isDeferred(false, null, 'u1'), false);
});
test('banner prominence', () => {
  assert.equal(isProminent('available', false), true);
  assert.equal(isProminent('available', true), false);
  assert.equal(isProminent('downloading', true), true);
  assert.equal(isProminent('ready', true), true);
  assert.equal(isProminent('idle', false), false);
  assert.equal(isProminent('error', false), false);
});
test('restart prompt warns about unsaved work', () => {
  const text = { body: 'Restart?', unsaved: (n) => `${n} unsaved` };
  assert.deepEqual(installPrompt(0, text), { body: 'Restart?', destructive: false });
  assert.deepEqual(installPrompt(2, text), { body: 'Restart?\n\n2 unsaved', destructive: true });
});
