import { test } from 'node:test';
import assert from 'node:assert/strict';
import { referenceNutrition } from '../src/lib/reference-nutrition';
import { validSubscriptions } from '../src/lib/subscriptions';
test('reference values never change with repeated descriptions or Arabic digits', () => {
  for (let i = 0; i < 12; i++) {
    assert.deepEqual(referenceNutrition('خوخ 150 جرام'), referenceNutrition('خوخ ١٥٠ جرام'));
    assert.equal(referenceNutrition('خوخ 150 جرام')?.calories, 39);
    assert.equal(referenceNutrition('أكلت تفاحة 150 جرام')?.calories, 52);
    assert.equal(referenceNutrition('تفاح 300 جرام')?.calories, 52);
  }
});
test('never mistakes modified foods, liquids or mixtures for raw reference food', () => {
  for (const text of ['خوخ 150 جرام 200 جرام', 'خوخ -150 جرام', 'عصير تفاح 150 مل', 'تفاح مقلي 150 جرام', 'خوخ 150 جرام وتفاح 100 جرام', 'تفاح بدون قشر 150 جرام', 'سلطة خضراء 160 جرام']) {
    assert.equal(referenceNutrition(text), null);
  }
});
test('server entitlement filtering separates sandbox, refunds, expiry, other products', () => {
  const good = { environment: 'production', gives_access: true, current_period_ends_at: 1000, entitlements: { items: [{ id: 'pro' }] } };
  assert.equal(validSubscriptions([good], 'pro', 'production', 500).length, 1);
  for (const change of [{ environment: 'sandbox' }, { gives_access: false }, { current_period_ends_at: 1 }, { pending_payment: true }, { entitlements: { items: [{ id: 'other' }] } }]) {
    assert.equal(validSubscriptions([{ ...good, ...change }], 'pro', 'production', 500).length, 0);
  }
});
