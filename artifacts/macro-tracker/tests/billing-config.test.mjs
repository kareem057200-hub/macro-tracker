import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const { outputText } = ts.transpileModule(readFileSync(new URL('../lib/billing-config.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.ESNext },
});
const { billingConfig, purchaseReadinessError, billingTestNotice } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
test('live client with test server never promises a no-charge Test Store purchase', () => {
  assert.match(billingTestNotice('live', false), /أوقفنا الشراء/);
  assert.doesNotMatch(billingTestNotice('live', false), /لا يتم خصم/);
  assert.match(billingTestNotice('live', true), /اختبار الترخيص/);
  assert.match(billingTestNotice('test', false), /متجر الاختبار/);
});
const base = { mode: 'test', platform: 'android', development: false, testKey: 'test_example' };
test('checkout requires a fresh configured backend with matching billing mode', () => {
  for (const kind of ['idle', 'loading', 'signedOut', 'offline', 'error', 'unavailable']) {
    assert.ok(purchaseReadinessError('live', { kind }));
  }
  for (const mode of ['live', 'test']) {
    assert.equal(purchaseReadinessError(mode, { kind: 'ok', status: { configured: true, mode } }), null);
    assert.ok(purchaseReadinessError(mode, { kind: 'ok', status: { configured: false, mode } }));
    assert.ok(purchaseReadinessError(mode, { kind: 'ok', status: { configured: true, mode: mode === 'live' ? 'test' : 'live' } }));
  }
});
test('internal Google Play license testing allows live store with sandbox verification only on Android', () => {
  const sandbox = { kind: 'ok', status: { configured: true, mode: 'test' } };
  assert.equal(purchaseReadinessError('live', sandbox, {
    platform: 'android',
    allowPlaySandboxTesting: true,
  }), null);
  assert.ok(purchaseReadinessError('live', sandbox, {
    platform: 'android',
    allowPlaySandboxTesting: false,
  }));
  assert.ok(purchaseReadinessError('live', sandbox, {
    platform: 'ios',
    allowPlaySandboxTesting: true,
  }));
  assert.ok(purchaseReadinessError('live', {
    kind: 'ok',
    status: { configured: false, mode: 'test' },
  }, {
    platform: 'android',
    allowPlaySandboxTesting: true,
  }));
});
test('blocks test keys on native release builds', () => {
  assert.equal(billingConfig(base).key, '');
  assert.ok(billingConfig(base).error);
  assert.equal(billingConfig({ ...base, platform: 'ios' }).key, '');
});
test('permits explicit debug and web test store use', () => {
  assert.equal(billingConfig({ ...base, development: true }).key, 'test_example');
  assert.equal(billingConfig({ ...base, platform: 'web' }).key, 'test_example');
});
test('live mode uses platform key and never falls back to test key', () => {
  assert.equal(billingConfig({ ...base, mode: 'live' }).key, '');
  assert.equal(billingConfig({ ...base, mode: 'live', androidKey: 'goog_example' }).key, 'goog_example');
  assert.equal(billingConfig({ ...base, mode: 'live', androidKey: 'test_example' }).key, '');
  assert.equal(billingConfig({ ...base, mode: 'live', platform: 'ios', iosKey: 'appl_example' }).key, 'appl_example');
});
