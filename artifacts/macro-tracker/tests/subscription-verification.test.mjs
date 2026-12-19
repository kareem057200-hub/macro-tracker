import test from 'node:test';
import assert from 'node:assert/strict';
import { verificationMessage } from '../lib/subscription-verification.ts';
test('verified sandbox payment is not described as a real payment or endless retry', () => {
  assert.match(verificationMessage('test_purchase'), /عملية اختبار Google Play/);
  assert.match(verificationMessage('test_purchase'), /لا تعاود الشراء/);
});
test('administrative expiry stays explicit and cannot be overridden by checkout', () => {
  assert.match(verificationMessage('admin_adjustment'), /لوحة الإدارة/);
  assert.match(verificationMessage('admin_adjustment'), /لا يلغي/);
});
test('pending payment directs the user away from repeat checkout', () => {
  assert.match(verificationMessage('pending_payment'), /لا تشترِ مرة أخرى/);
  assert.equal(verificationMessage('none'), null);
  assert.equal(verificationMessage(undefined), null);
});
