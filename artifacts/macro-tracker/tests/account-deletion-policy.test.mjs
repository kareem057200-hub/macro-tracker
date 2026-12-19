import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  accountProgressPhotoUris,
  deleteAccountBeforeReminderCleanup,
  isAccountOwnedStorageKey,
  startupIdentityBelongsToUser,
} from '../lib/account-deletion-policy.ts';

test('account deletion failure never cancels local reminders', async () => {
  let cancelled = false;
  await assert.rejects(
    deleteAccountBeforeReminderCleanup(
      async () => { throw new Error('server unavailable'); },
      async () => { cancelled = true; },
    ),
    /server unavailable/,
  );
  assert.equal(cancelled, false);
});

test('local reminders are cancelled only after server deletion succeeds', async () => {
  const order = [];
  const result = await deleteAccountBeforeReminderCleanup(
    async () => { order.push('server'); },
    async () => { order.push('reminders'); },
  );
  assert.deepEqual(order, ['server', 'reminders']);
  assert.deepEqual(result, { reminderCleanupFailed: false });
});

test('reminder cleanup failure does not turn a successful server deletion into failure', async () => {
  const result = await deleteAccountBeforeReminderCleanup(
    async () => {},
    async () => { throw new Error('notification service unavailable'); },
  );
  assert.deepEqual(result, { reminderCleanupFailed: true });
});

test('account deletion selects only keys owned by the current account', () => {
  const ownId = 'user_abc';
  assert.equal(isAccountOwnedStorageKey('macro-tracker-local-v1:user:user_abc', ownId), true);
  assert.equal(isAccountOwnedStorageKey('macro-tracker-local-v1:user:user_abc:guest-choice', ownId), true);
  assert.equal(isAccountOwnedStorageKey('macro-tracker-favorites-v2:user:user_abc', ownId), true);
  assert.equal(isAccountOwnedStorageKey('macro-tracker-favorites-v2:user:user_abc:revision', ownId), true);
  assert.equal(isAccountOwnedStorageKey('macro-coach-history-v1:owner:user:user_abc', ownId), true);
  assert.equal(isAccountOwnedStorageKey('macro-coach-history-v1:owner:user:user_abc2', ownId), false);
  assert.equal(isAccountOwnedStorageKey('macro-tracker-local-v1:user:user_other', ownId), false);
  assert.equal(isAccountOwnedStorageKey('macro-tracker-device-theme-v1', ownId), false);
  assert.equal(isAccountOwnedStorageKey('macro-tracker-product-library-v1', ownId), false);
});

test('account deletion only returns that account’s local progress photos', () => {
  const photos = JSON.stringify([
    { uri: 'file:///app/Documents/body-progress/own-photo.jpg' },
    { uri: 'file:///app/Documents/body-progress/../another-user.jpg' },
    { uri: 'file:///app/Documents/body-progress/%2e%2e/another-user.jpg' },
    { uri: 'https://example.com/photo.jpg' },
  ]);
  assert.deepEqual(
    accountProgressPhotoUris(photos, 'file:///app/Documents/'),
    ['file:///app/Documents/body-progress/own-photo.jpg'],
  );
  assert.deepEqual(accountProgressPhotoUris('{broken', 'file:///app/Documents/'), []);
});

test('only the matching cached offline identity is removed', () => {
  assert.equal(startupIdentityBelongsToUser('account:user_abc', 'user_abc'), true);
  assert.equal(startupIdentityBelongsToUser('account:user_other', 'user_abc'), false);
  assert.equal(startupIdentityBelongsToUser('guest', 'user_abc'), false);
});
