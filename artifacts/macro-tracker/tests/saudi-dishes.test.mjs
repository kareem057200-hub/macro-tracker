import test from 'node:test';
import assert from 'node:assert/strict';
import { searchLocalSaudiDishes } from '../lib/foods.ts';

test('finds Saudi dishes with Arabic spellings and everyday aliases offline', () => {
  const cases = [
    ['كبسه دجاج', 'SAUDI-SFCT-2026-CHICKEN-KABSA'],
    ['مظبي', 'SAUDI-USDA-ROASTED-CHICKEN-MADHBI'],
    ['رز بخاري', 'SAUDI-SFCT-2026-BUKHARI-CHICKEN'],
    ['شاورما', 'SAUDI-USDA-SHAWARMA-ESTIMATE'],
    ['تَمِيس', 'SAUDI-USDA-TAMEES-BREAD-PROXY'],
    ['بيض بالطماطم', 'SAUDI-RECIPE-SHAKSHUKA'],
    ['مصوب', 'SAUDI-FRONTIERS-2025-MASOUB'],
    ['عريكه', 'SAUDI-FRONTIERS-2025-AREEKA'],
    ['حمص بالطحينه', 'SAUDI-USDA-HUMMUS-ESTIMATE'],
    ['مطبق دجاج', 'SAUDI-SFCT-2026-CHICKEN-MUTABBAQ'],
    ['بابا غنوج', 'SAUDI-BAHRAIN-2025-MUTABAL'],
    ['tahini salad', 'SAUDI-ESTIMATE-TAHINI-SALAD'],
  ];

  for (const [query, expectedId] of cases) {
    assert.ok(
      searchLocalSaudiDishes(query).some((food) => food.id === expectedId),
      `expected "${query}" to find ${expectedId}`,
    );
  }
});

test('keeps every local dish sourced, adjustable, and visibly approximate', () => {
  const foods = searchLocalSaudiDishes('مندي');
  assert.equal(foods.length, 1);
  const mandi = foods[0];
  assert.equal(mandi.source, 'manual');
  assert.equal(mandi.nutritionIsApproximate, true);
  assert.equal(mandi.nutritionConfidence, 'low');
  assert.equal(mandi.nutritionComplete, true);
  assert.ok(mandi.sourceId);
  assert.match(mandi.sourceUrl, /^https:\/\//);
  assert.ok(mandi.servingOptions.some((option) => option.label === 'صحن متوسط'));
});

test('does not guess values absent from sources', () => {
  const foods = searchLocalSaudiDishes('بخاري');
  assert.ok(foods.length > 0);
  for (const food of foods) {
    assert.equal(food.fiber, undefined);
    assert.equal(food.nutritionConfidence, 'low');
    assert.match(food.nutritionConfidenceReason, /غير محدد/);
  }
});
