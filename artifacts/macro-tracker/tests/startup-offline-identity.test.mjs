import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  encodeStartupOfflineIdentity,
  parseStartupOfflineIdentity,
} from '../lib/startup-offline-identity.ts';

test('offline startup reuses only a previously verified account or guest marker', () => {
  assert.deepEqual(parseStartupOfflineIdentity(encodeStartupOfflineIdentity({ kind: 'account', userId: 'user_123' })), {
    kind: 'account', userId: 'user_123',
  });
  assert.deepEqual(parseStartupOfflineIdentity(encodeStartupOfflineIdentity({ kind: 'guest' })), { kind: 'guest' });
  for (const invalid of [null, '', 'account:', 'account:user/private', 'unknown']) {
    assert.equal(parseStartupOfflineIdentity(invalid), null);
  }
});
