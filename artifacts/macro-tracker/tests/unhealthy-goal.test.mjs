import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateNutritionEstimate, isUnhealthyLossGoal } from '../lib/nutrition-calculations.ts';

const base = { age: 25, heightCm: 170, currentWeightKg: 45, sexForFormula: 'female', activityLevel: 'sedentary', goal: 'lose' };

test('underweight loss goal gets a warning and no deficit', () => {
  assert.equal(isUnhealthyLossGoal(base), true);
  assert.equal(calculateNutritionEstimate(base).goals.calories, calculateNutritionEstimate({ ...base, goal: 'maintain' }).goals.calories);
});

test('healthy loss goal is unchanged', () => {
  assert.equal(isUnhealthyLossGoal({ ...base, currentWeightKg: 85, targetWeightKg: 70 }), false);
  assert.equal(isUnhealthyLossGoal({ ...base, currentWeightKg: 60, targetWeightKg: 45 }), true);
});
