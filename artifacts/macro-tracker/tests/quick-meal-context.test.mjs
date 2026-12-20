import test from 'node:test';
import assert from 'node:assert/strict';
import { buildQuickMealDetails } from '../lib/quick-meal-context.ts';

test('forwards only the meal context explicitly selected by the user', () => {
  assert.equal(
    buildQuickMealDetails('دجاج مع أرز', { preparation: 'grilled', additions: 'none', portion: 'half_plate' }),
    'دجاج مع أرز\nطريقة التحضير التي اختارها المستخدم: مشوي.\nالإضافات التي اختارها المستخدم: بدون زيت أو صوص مضاف.\nحجم الحصة الذي اختاره المستخدم: نصف الصحن.',
  );
  assert.equal(buildQuickMealDetails('', {}), '');
});
