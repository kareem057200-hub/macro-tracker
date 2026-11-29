import test from 'node:test';
import assert from 'node:assert/strict';
import { bmiCategory, bmiExplanation } from '../lib/nutrition-calculations.ts';

test('BMI display avoids applying adult categories to under-18 users', () => {
  assert.equal(bmiCategory(24.9, 17), 'مؤشر متابعة عام');
});

test('adult BMI bands remain consistent', () => {
  assert.equal(bmiCategory(18.4, 25), 'أقل من النطاق المعتاد');
  assert.equal(bmiCategory(24.9, 25), 'ضمن النطاق المعتاد');
  assert.equal(bmiCategory(25, 25), 'أعلى من النطاق المعتاد');
  assert.equal(bmiCategory(30, 25), 'مرتفع');
});

test('BMI explanation puts 24.5 in the adult usual range without labeling it overweight', () => {
  const explanation = bmiExplanation(24.5, 25);
  assert.match(explanation, /24\.5/);
  assert.match(explanation, /النطاق المعتاد/);
  assert.match(explanation, /ليس ضمن فئة زيادة الوزن/);
});

test('under-18 BMI explanation requires age and growth context', () => {
  const explanation = bmiExplanation(24.5, 17);
  assert.match(explanation, /العمر والنمو/);
  assert.match(explanation, /حدود البالغين/);
});
