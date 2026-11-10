import test from "node:test";
import assert from "node:assert/strict";
import { validateMealRecommendations, type MealRecommendationFood } from "../src/lib/meal-recommendations";

const foods: MealRecommendationFood[] = [
  { id: "chicken", name: "صدر دجاج", calories: 165, protein: 31, carbs: 0, fat: 3.6, recipe: false },
  { id: "rice", name: "أرز مطبوخ", calories: 130, protein: 2.7, carbs: 28.2, fat: 0.3, recipe: false },
];
const remaining = { calories: 300, protein: 25, carbs: 35, fat: 5 };

test("accepts a recommendation made from available foods and calculates its macros", () => {
  const result = validateMealRecommendations({
    suggestions: [{
      title: "دجاج مع أرز",
      reason: "يعطيك بروتينًا وكربوهيدرات ضمن المتبقي.",
      items: [{ foodId: "chicken", grams: 70 }, { foodId: "rice", grams: 100 }],
      totals: { calories: 99999, protein: 99999, carbs: 99999, fat: 99999 },
    }],
  }, foods, remaining);
  assert.deepEqual(result[0].items, [{ foodId: "chicken", grams: 70 }, { foodId: "rice", grams: 100 }]);
  assert.deepEqual(result[0].totals, { calories: 246, protein: 24.4, carbs: 28.2, fat: 2.8 });
});

test("rejects model-invented food IDs", () => {
  assert.throws(() => validateMealRecommendations({
    suggestions: [{
      title: "Meal",
      reason: "Reason",
      items: [{ foodId: "invented", grams: 100 }],
    }],
  }, foods, remaining));
});

test("rejects meal portions that exceed remaining calories", () => {
  assert.throws(() => validateMealRecommendations({
    suggestions: [{
      title: "Meal",
      reason: "Reason",
      items: [{ foodId: "chicken", grams: 250 }, { foodId: "rice", grams: 200 }],
    }],
  }, foods, { calories: 250, protein: 100, carbs: 100, fat: 100 }));
});
