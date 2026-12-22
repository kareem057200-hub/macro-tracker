import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateRecipe, makeRecipeFood, isRecipeFood, recipePortionGrams } from '../lib/recipes.ts';
import { DiaryStore, mergeDiary } from '../lib/diary-store.ts';
import { validDiary, retainDiaryDeletions } from '../../api-server/src/lib/diary-validation.ts';

// Synthetic user-entered label values: these are fixtures, not a nutrition catalog.
const milk = { id: 'milk', name: 'حليب اختبار', brand: '', source: 'manual',
  nutritionBasis: '100ml', calories: 60, protein: 3, carbs: 5, fat: 3 };
const flour = { id: 'flour', name: 'دقيق اختبار', brand: '', source: 'manual',
  nutritionBasis: '100g', calories: 360, protein: 10, carbs: 75, fat: 2 };
const ingredients = () => [
  { id: 'one', food: { ...milk }, amount: 200 },
  { id: 'two', food: { ...flour }, amount: 100 },
];
const definition = () => ({ ingredients: ingredients(), servings: 4, yieldGrams: 250, notes: 'اختبار' });
test('mixed ml and grams scale each ingredient once and use explicit cooked yield', () => {
  const result = calculateRecipe(ingredients(), 4, 250);
  assert.deepEqual(result.totals, { calories: 480, protein: 16, carbs: 85, fat: 8 });
  assert.equal(result.per100.calories, 192);
  assert.equal(result.perServing.calories, 120);
  const food = makeRecipeFood('recipe-1', 'كيكة اختبار', definition());
  assert.equal(isRecipeFood(food), true);
  assert.equal(food.nutritionBasis, '100g');
  const grams = recipePortionGrams(food.recipe, 1.5);
  assert.equal(grams, 93.75);
  assert.equal(food.calories * grams / 100, 180);
});
test('recipe micronutrients use source values and remain unknown when any ingredient is missing them', () => {
  const withMicros = [
    { id: 'one', food: { ...milk, fiber: 0.1, sugar: 5, sodium: 50, potassium: 100, iron: 0.1, vitaminB12: 0.2, calcium: 20, vitaminD: 2 }, amount: 200 },
    { id: 'two', food: { ...flour, fiber: 2, sugar: 3, sodium: 10, potassium: 30, iron: 2, vitaminB12: 0, calcium: 50, vitaminD: 0 }, amount: 100 },
  ];
  const result = calculateRecipe(withMicros, 4, 250);
  assert.deepEqual(result.microTotals, { fiber: 2.2, sugar: 13, sodium: 110, potassium: 230, iron: 2.2, vitaminB12: 0.4, calcium: 90, vitaminD: 4 });
  assert.deepEqual(result.microPer100, { fiber: 0.88, sugar: 5.2, sodium: 44, potassium: 92, iron: 0.88, vitaminB12: 0.16, calcium: 36, vitaminD: 1.6 });
  const recipe = makeRecipeFood('recipe-micros', 'كيكة', {
    ingredients: withMicros, servings: 4, yieldGrams: 250, notes: '',
  });
  assert.equal(recipe.fiber, 0.88);
  assert.equal(recipe.sodium, 44);
  assert.equal(recipe.vitaminB12, 0.16);
  assert.equal(makeRecipeFood('recipe-unknown', 'وصفة', definition()).fiber, undefined);
});
test('invalid recipes never become empty or fabricated nutrition', () => {
  for (const number of [0, -1, NaN, Infinity]) {
    assert.throws(() => calculateRecipe(ingredients(), number, 250));
    assert.throws(() => calculateRecipe(ingredients(), 4, number));
    assert.throws(() => calculateRecipe([{ id: 'one', food: milk, amount: number }], 4, 250));
  }
  assert.throws(() => calculateRecipe([], 4, 250));
  assert.throws(() => calculateRecipe([...ingredients(), ingredients()[0]], 4, 250));
  assert.throws(() => calculateRecipe([{ id: 'bad', amount: 100, food: { ...milk, calories: NaN } }], 4, 250));
  assert.throws(() => calculateRecipe([{ id: 'serving', amount: 1, food: { ...milk, nutritionBasis: 'serving' } }], 4, 250), /وحدة المكوّن غير صالحة/);
  assert.throws(() => makeRecipeFood('id', ' ', definition()));
  assert.throws(() => calculateRecipe(ingredients(), 4, 1), /وزن الوصفة النهائي صغير جدًا/);
  assert.equal(isRecipeFood({ ...milk, recipe: {} }), false);
});
test('ingredient snapshots, approximation, and historical recipe values survive edits', () => {
  const input = definition();
  input.ingredients[0].food.nutritionIsApproximate = true;
  const first = makeRecipeFood('recipe-1', 'كيكة', input);
  assert.equal(first.nutritionIsApproximate, true);
  const diaryEntry = { food: first, grams: 62.5, calories: first.calories * 0.625 };
  input.ingredients[0].food.calories = 80;
  const edited = makeRecipeFood('recipe-1', 'كيكة معدلة', input);
  assert.equal(first.recipe.ingredients[0].food.calories, 60);
  assert.equal(edited.recipe.ingredients[0].food.calories, 80);
  assert.equal(diaryEntry.calories, 120);
  assert.equal(diaryEntry.food.name, 'كيكة');
});
test('recipe records use existing versioned custom-food reconciliation, deletion wins', () => {
  const food = makeRecipeFood('recipe-1', 'كيكة', definition());
  const base = { customFoods: [food] };
  const remote = { customFoods: [], _deleted: { customFoods: ['recipe-1'] } };
  assert.deepEqual(mergeDiary(base, base, remote).customFoods, []);
  const legacy = { customFoods: [{ id: 'another', calories: 100 }] };
  const merged = mergeDiary(base, legacy, { customFoods: [food] });
  assert.equal(merged.customFoods.some(item => item.id === 'recipe-1'), false);
});
test('recipes persist after reload, never leak into another owner or change history', async () => {
  const values = new Map();
  const storage = { getItem: async key => values.get(key) ?? null, setItem: async (key, value) => { values.set(key, value); } };
  const initial = { entries: [], customFoods: [] };
  const store = new DiaryStore('user-A', storage, initial, value => value, null, () => {});
  await store.load();
  const recipe = makeRecipeFood('recipe-1', 'كيكة', definition());
  store.update({ ...store.current, customFoods: [recipe] });
  await store.persist();
  const reloaded = new DiaryStore('user-A', storage, initial, value => value, null, () => {});
  await reloaded.load();
  assert.deepEqual(reloaded.current.customFoods, [recipe]);
  assert.deepEqual(reloaded.current.entries, []);
  const other = new DiaryStore('user-B', storage, initial, value => value, null, () => {});
  await other.load();
  assert.deepEqual(other.current.customFoods, []);
});

test('existing cloud contract retains ingredient metadata and recipe tombstones', async () => {
  const empty = { entries: [], customFoods: [], weightLogs: [], bodyLogs: [], waterLogs: {},
    waterGoal: 2000, mealCountGoal: 4, personalProfile: null,
    goals: { calories: 2000, protein: 130, carbs: 220, fat: 65 },
    workoutPlans: [], workoutSessions: [], activeWorkout: null };
  const recipe = makeRecipeFood('recipe-cloud', 'كيكة', definition());
  let cloud = { snapshot: empty, updatedAt: 'v1' };
  const values = new Map();
  const storage = { getItem: async key => values.get(key) ?? null, setItem: async (key, value) => { values.set(key, value); } };
  const store = new DiaryStore('owner', storage, empty, value => {
    assert.equal(validDiary(value), true);
    return value;
  }, {
    get: async () => structuredClone(cloud),
    put: async snapshot => {
      assert.equal(validDiary(snapshot), true);
      cloud = { snapshot: retainDiaryDeletions(cloud.snapshot, snapshot), updatedAt: 'v2' };
      return structuredClone(cloud);
    },
  }, () => {});
  await store.load();
  await store.sync();
  store.update({ ...store.current, customFoods: [recipe] });
  await store.sync();
  assert.deepEqual(cloud.snapshot.customFoods[0].recipe.ingredients, recipe.recipe.ingredients);
  store.update({ ...store.current, customFoods: [] });
  await store.sync();
  assert.deepEqual(cloud.snapshot.customFoods, []);
  assert.equal(cloud.snapshot._deleted.customFoods.includes(recipe.id), true);
});

test('cloud diary accepts an exact serving-basis restaurant portion', () => {
  const food = {
    id: 'official-mcdonalds-sa-big-mac',
    name: 'بيغ ماك',
    brand: "McDonald's السعودية",
    source: 'manual',
    nutritionBasis: 'serving',
    serving: 'السندويتش كامل (225 غ)',
    servingUnit: 'سندويتش',
    calories: 603,
    protein: 22.6,
    carbs: 52.7,
    fat: 31.1,
  };
  const snapshot = {
    entries: [{
      id: 'meal-1', date: '2026-12-22', meal: 'الغداء', food, grams: 1,
      calories: 603, protein: 22.6, carbs: 52.7, fat: 31.1,
    }],
    customFoods: [], weightLogs: [], bodyLogs: [], waterLogs: {},
    waterGoal: 2000, mealCountGoal: 4, personalProfile: null,
    goals: { calories: 2000, protein: 130, carbs: 220, fat: 65 },
    workoutPlans: [], workoutSessions: [], activeWorkout: null,
  };
  assert.equal(validDiary(snapshot), true);
});
