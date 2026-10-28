import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const source = readFileSync(new URL('../lib/startup-diagnostic.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
});
const { startupDiagnostic } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);

test('classifies startup failures without exposing exception contents', () => {
  for (const [message, code] of [
    ['Missing publishableKey: pk_test_private', 'AUTH_PUBLIC_KEY'],
    ['useAuth must be used in ClerkProvider', 'AUTH_PROVIDER'],
    ['No QueryClient set', 'QUERY_PROVIDER'],
    ['No safe area value available', 'SAFE_AREA'],
    ['TurboModule unavailable', 'NATIVE_MODULE'],
    ['Worklets mismatch', 'ANIMATION_RUNTIME'],
    ['RevenueCat failed', 'SUBSCRIPTION_INIT'],
    ['Network error', 'STARTUP_NETWORK'],
    ['Unexpected secret=user@example.com token=abcdef', 'STARTUP_UNKNOWN'],
  ]) {
    const error = new Error(message);
    error.stack = 'PRIVATE_STACK https://private.example/?token=secret';
    const result = startupDiagnostic(error);
    assert.ok(result.includes(code));
    assert.ok(!result.includes(message));
    assert.ok(!result.includes('PRIVATE_STACK'));
    assert.ok(!result.includes('user@example.com'));
    assert.ok(!result.includes('pk_test_private'));
  }
});

test('fingerprints are stable and distinguish unknown failures', () => {
  assert.equal(startupDiagnostic(new Error('one')), startupDiagnostic(new Error('one')));
  assert.notEqual(startupDiagnostic(new Error('one')), startupDiagnostic(new Error('two')));
});
