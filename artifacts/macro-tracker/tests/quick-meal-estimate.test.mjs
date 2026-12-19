import { test } from 'node:test';
import assert from 'node:assert/strict';
import { portionAmountFrom, scalePer100, describeQuickError } from '../lib/quick-meal-estimate.ts';

test('portion amount only from server portionGrams', () => {
  assert.equal(portionAmountFrom({ portionGrams: 420 }), '420');
  assert.equal(portionAmountFrom({ portionGrams: 312.46 }), '312.5');
  assert.equal(portionAmountFrom({}), '');
  assert.equal(portionAmountFrom({ portionGrams: 0 }), '');
  assert.equal(portionAmountFrom({ portionGrams: 20000 }), '');
});

test('scales per100 exactly once', () => {
  const r = scalePer100({ calories: 150, protein: 10, carbs: 20, fat: 5 }, 250);
  assert.deepEqual(r, { calories: 375, protein: 25, carbs: 50, fat: 12.5 });
  assert.equal(scalePer100({ calories: 150, protein: 1, carbs: 1, fat: 1 }, Number.NaN).calories, 0);
});

test('maps paid gate errors to subscribe path', () => {
  assert.equal(describeQuickError({ status: 402 }, 'x').action, 'subscribe');
  assert.equal(describeQuickError({ status: 401 }, 'x').action, 'signin');
  assert.equal(describeQuickError({ status: 500, data: { error: 'خطأ' } }, 'x').message, 'خطأ');
  assert.equal(describeQuickError(null, 'fallback').message, 'fallback');
});

test('distinguishes network failures from API errors', () => {
  assert.equal(describeQuickError(new TypeError('Network request failed'), 'fallback').message,
    'يبدو أن الاتصال ضعيف حاليًا. تحقق من الإنترنت وحاول مرة أخرى.');
  assert.equal(describeQuickError({ status: 503 }, 'fallback').message,
    'خدمة التحليل مشغولة مؤقتًا. جرّب مرة أخرى بعد قليل.');
  assert.equal(describeQuickError({ status: 403 }, 'fallback').message,
    'لا تملك صلاحية استخدام هذه الميزة. سجّل الدخول وتحقق من باقتك.');
  assert.equal(describeQuickError(new Error('invalid response shape'), 'fallback').message, 'fallback');
});
