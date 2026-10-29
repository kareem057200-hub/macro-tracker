import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const { outputText } = ts.transpileModule(readFileSync(new URL('../lib/billing-config.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.ESNext },
});
const { billingConfig } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
const base = { mode: 'test', platform: 'android', development: false, testKey: 'test_example' };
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
