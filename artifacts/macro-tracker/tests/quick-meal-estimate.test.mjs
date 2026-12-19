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
  assert.equal(describeQuickError({ status: 403 }, 'x').action, 'subscribe');
  assert.equal(describeQuickError({ status: 401 }, 'x').message, 'سجّل الدخول أولًا عشان نقدر نحلّل وجبتك.');
  assert.equal(describeQuickError({ status: 500, data: { error: 'خطأ' } }, 'x').message, 'خطأ');
  assert.equal(describeQuickError(null, 'fallback').message, 'fallback');
});

test('distinguishes network failures from API errors', () => {
  assert.equal(describeQuickError(new TypeError('Network request failed'), 'fallback').message,
    'يبدو إن الاتصال ضعيف حاليًا — تأكد من الإنترنت وجرّب مرة ثانية.');
  assert.equal(describeQuickError({ status: 503 }, 'fallback').message,
    'خدمة التحليل مشغولة لحظيًا — جرّب بعد ثوانٍ قليلة.');
  assert.equal(describeQuickError({ status: 403 }, 'fallback').message,
    'هذي الميزة ضمن الباقة المميزة — فعّل اشتراكك للاستمرار.');
  assert.equal(describeQuickError({ status: 413 }, 'fallback').message,
    'حجم الصورة كبير شوي — صوّر الطبق من مسافة أقرب وجرّب مرة ثانية.');
  assert.equal(describeQuickError({ status: 413 }, 'fallback', 'audio').message,
    'التسجيل الصوتي طويل أو كبير جدًا. سجّل مقطعًا أقصر.');
  assert.equal(describeQuickError(new Error('invalid response shape'), 'fallback').message, 'fallback');
});
