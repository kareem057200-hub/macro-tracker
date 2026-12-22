import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_DIARY_AMOUNT, normalizeNutritionLabel, nutritionForLabel } from '../lib/nutrition-label.ts';

test('30 g containing 100 kcal records 100 kcal for 30 g and 200 for 60 g', () => {
  const per100 = normalizeNutritionLabel({ calories: 100, protein: 3, carbs: 15, fat: 2 }, 30);
  assert.ok(Math.abs(per100.calories - 333.3333333333333) < 1e-9);
  assert.equal(nutritionForLabel(per100, 30).calories, 100);
  assert.equal(nutritionForLabel(per100, 60).calories, 200);
});
test('large portion macros may exceed 100 g before normalization; ml are never converted to grams', () => {
  const result = normalizeNutritionLabel({ calories: 800, protein: 20, carbs: 150, fat: 10 }, 200);
  assert.equal(result.carbs, 75);
  assert.equal(result.calories, 400);
  assert.deepEqual(nutritionForLabel(result, 200), { calories: 800, protein: 20, carbs: 150, fat: 10 });
});
test('zero, missing, nonfinite or impossible label data cannot become accepted nutrition', () => {
  const data = { calories: 100, protein: 3, carbs: 15, fat: 2 };
  for (const amount of [0, -1, NaN, Infinity, 100001]) assert.throws(() => normalizeNutritionLabel(data, amount));
  assert.throws(() => normalizeNutritionLabel({ ...data, protein: -1 }, 30));
  assert.throws(() => normalizeNutritionLabel({ ...data, calories: NaN }, 30));
  assert.throws(() => normalizeNutritionLabel({ ...data, fat: 31 }, 30));
});
test('diary portions and nutrition label basis have a 10 kg upper bound', () => {
  assert.equal(MAX_DIARY_AMOUNT, 10000);
  assert.doesNotThrow(() => normalizeNutritionLabel({ calories: 100, protein: 3, carbs: 15, fat: 2 }, 10000));
  assert.throws(() => normalizeNutritionLabel({ calories: 100, protein: 3, carbs: 15, fat: 2 }, 10001));
  assert.throws(() => nutritionForLabel({ calories: 100, protein: 3, carbs: 15, fat: 2 }, 10001));
});
