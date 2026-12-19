import { test } from 'node:test';
import assert from 'node:assert/strict';
import { googleRedirectUriFor } from '../lib/google-auth-redirect.ts';

test('native Google OAuth uses the HTTPS callback when a domain is configured', () => {
  assert.equal(
    googleRedirectUriFor('native', 'https://macro.example.replit.app///', 'macro-tracker://oauth-native-callback'),
    'https://macro.example.replit.app/api/auth/oauth-callback',
  );
});

test('browser Google OAuth keeps its browser callback', () => {
  assert.equal(
    googleRedirectUriFor('web', 'macro.example.replit.app', 'https://preview.example.replit.dev/'),
    'https://preview.example.replit.dev/',
  );
});

test('native Google OAuth falls back to the app scheme without a domain', () => {
  assert.equal(
    googleRedirectUriFor('native', undefined, 'macro-tracker://oauth-native-callback'),
    'macro-tracker://oauth-native-callback',
  );
});
