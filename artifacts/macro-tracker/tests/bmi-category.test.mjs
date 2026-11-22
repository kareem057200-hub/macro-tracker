import test from 'node:test';
import assert from 'node:assert/strict';
import { bmiCategory } from '../lib/nutrition-calculations.ts';

test('BMI display avoids applying adult categories to under-18 users', () => {
  assert.equal(bmiCategory(24.9, 17), 'مؤشر متابعة عام');
});

test('adult BMI bands remain consistent', () => {
  assert.equal(bmiCategory(18.4, 25), 'أقل من النطاق المعتاد');
  assert.equal(bmiCategory(24.9, 25), 'ضمن النطاق المعتاد');
  assert.equal(bmiCategory(25, 25), 'أعلى من النطاق المعتاد');
  assert.equal(bmiCategory(30, 25), 'مرتفع');
});
