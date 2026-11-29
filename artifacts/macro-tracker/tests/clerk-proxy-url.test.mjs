import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveClerkProxyUrl } from '../lib/clerk-proxy-url.ts';

const productionProxy = 'https://macro-tracker.example.replit.app/api/__clerk';

test('web preview does not inherit the native production proxy from Expo config', () => {
  assert.equal(resolveClerkProxyUrl('web', undefined, productionProxy), undefined);
});

test('published web uses the proxy forwarded by the build environment', () => {
  assert.equal(
    resolveClerkProxyUrl('web', productionProxy, 'https://stale.example/api/__clerk'),
    productionProxy,
  );
});

test('native release uses its Expo config proxy when build env forwarding is absent', () => {
  assert.equal(resolveClerkProxyUrl('native', undefined, productionProxy), productionProxy);
});

test('native build environment takes precedence over a stale config URL', () => {
  const currentProxy = 'https://current.example.replit.app/api/__clerk';
  assert.equal(resolveClerkProxyUrl('native', currentProxy, productionProxy), currentProxy);
});
