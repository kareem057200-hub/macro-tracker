import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  accountProgressPhotoUris,
  isAccountOwnedStorageKey,
  startupIdentityBelongsToUser,
} from '../lib/account-deletion-policy.ts';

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
