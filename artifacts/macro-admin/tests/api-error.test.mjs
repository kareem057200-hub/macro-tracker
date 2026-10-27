import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adminErrorMessage } from '../src/lib/api-error.ts';

test('displays actionable no-device and cooldown errors', () => {
  for (const status of [400, 429]) {
    assert.equal(adminErrorMessage({ status, data: { error: 'رسالة الخادم' } }, 'اتصال'), 'رسالة الخادم');
  }
});
test('handles session expiration and does not expose internal server errors', () => {
  assert.match(adminErrorMessage({ status: 401 }, ''), /الجلسة/);
  assert.doesNotMatch(adminErrorMessage({ status: 500, data: { error: 'private SQL details' } }, ''), /SQL/);
  assert.equal(adminErrorMessage(new TypeError('Failed to fetch'), 'اتصال'), 'اتصال');
});
