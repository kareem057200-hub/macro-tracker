import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWeeklyShoppingItems,
  getWeekStartSunday,
  shoppingCategoryForFood,
} from '../lib/weekly-shopping-list.ts';

const food = (id, name, nutritionBasis = '100g') => ({
  id, name, brand: '', calories: 100, protein: 10, carbs: 10, fat: 1,
  source: 'manual', nutritionBasis,
});

test('weekly shopping list aggregates selected recipes by food and serving scale', () => {
  const chicken = food('chicken', 'دجاج');
  const rice = food('rice', 'أرز');
  const recipes = [
    { id: 'r1', name: 'كبسة', recipe: { servings: 2, ingredients: [
      { id: 'a', food: chicken, amount: 400 },
      { id: 'b', food: rice, amount: 200 },
    ] } },
    { id: 'r2', name: 'دجاج مشوي', recipe: { servings: 1, ingredients: [
      { id: 'c', food: chicken, amount: 150 },
    ] } },
  ];
  const items = buildWeeklyShoppingItems(recipes, [
    { recipeId: 'r1', servings: 2 },
    { recipeId: 'r2', servings: 1 },
  ]);
  assert.deepEqual(items.map(({ name, amount, category }) => ({ name, amount, category })), [
    { name: 'دجاج', amount: 550, category: 'protein' },
    { name: 'أرز', amount: 200, category: 'grains' },
  ]);
});

test('uses volume units for liquid ingredients and ignores deleted recipes', () => {
  const milk = food('milk', 'حليب', '100ml');
  const items = buildWeeklyShoppingItems([
    { id: 'r1', name: 'مشروب', recipe: { servings: 2, ingredients: [{ id: 'i', food: milk, amount: 300 }] } },
  ], [
    { recipeId: 'r1', servings: 1 },
    { recipeId: 'deleted', servings: 3 },
  ]);
  assert.equal(items.length, 1);
  assert.equal(items[0].amount, 150);
  assert.equal(items[0].unit, 'ml');
  assert.equal(items[0].category, 'dairy');
});

test('classifies common ingredient categories and starts weeks on Sunday', () => {
  assert.equal(shoppingCategoryForFood('Tomato'), 'produce');
  assert.equal(shoppingCategoryForFood('Greek yogurt'), 'dairy');
  assert.equal(shoppingCategoryForFood('Rice'), 'grains');
  assert.equal(shoppingCategoryForFood('Unknown sauce'), 'other');
  assert.equal(getWeekStartSunday('2026-12-20'), '2026-12-20');
  assert.equal(getWeekStartSunday('2026-12-23'), '2026-12-20');
  assert.equal(getWeekStartSunday('2026-02-30'), null);
});
