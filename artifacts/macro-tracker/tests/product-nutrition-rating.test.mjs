import test from 'node:test';
import assert from 'node:assert/strict';
import { rateProductNutrition } from '../lib/product-nutrition-rating.ts';

test('high protein or fiber is a positive indicator only without a recorded concern', () => {
  assert.equal(rateProductNutrition({ protein: 14, fiber: 2, sodium: 350, saturatedFat: 1, nutritionConfidence: 'high' }).level, 'positive');
  assert.equal(rateProductNutrition({ protein: 2, fiber: 7, sodium: 350, saturatedFat: 1, nutritionConfidence: 'medium' }).level, 'positive');
  assert.equal(rateProductNutrition({ protein: 14, fiber: 2, sodium: 1400, saturatedFat: 1, nutritionConfidence: 'high' }).level, 'caution');
});

test('reports missing source values as unknown and labels total sugar accurately', () => {
  const missing = rateProductNutrition({ protein: 4, nutritionConfidence: 'medium' });
  assert.equal(missing.level, 'moderate');
  assert.match(missing.note, /غير متوفرة/);
  const sugar = rateProductNutrition({ protein: 4, sugar: 20, sodium: 350, saturatedFat: 1, nutritionConfidence: 'high' });
  assert.match(sugar.note, /السكر الكلي/);
  assert.match(sugar.note, /لا يعني ذلك أنه مضاف/);
});
