import test from "node:test";
import assert from "node:assert/strict";
import {
  matchAiRecipePreference,
  aiRecipeFoodOptions,
  validateAiRecipe,
  validateAiRecipeImport,
  InvalidAiRecipeError,
} from "../src/lib/ai-recipe-generation";

const remaining = { calories: 300, protein: 20, carbs: 12, fat: 20 };
const recipe = {
  title: "طماطم وبيض سريع",
  summary: "وجبة لشخص واحد مع بيض وطماطم.",
  ingredients: [
    { foodId: "171287", grams: 100, preparation: "مخفوق" },
    { foodId: "170457", grams: 100, preparation: "مقطع" },
    { foodId: "171413", grams: 5, preparation: "للطهي" },
  ],
  steps: ["سخّن الزيت في مقلاة صغيرة.", "أضف البيض والطماطم واطههما جيدًا."],
};

test("matches requested Arabic ingredients to exact USDA reference foods", () => {
  const matched = matchAiRecipePreference("بيض مع طماطم");
  assert.deepEqual(matched?.map((food) => food.id).sort(), ["170457", "171287"]);
  assert.deepEqual(matchAiRecipePreference("بيض وطماطم")?.map((food) => food.id).sort(), ["170457", "171287"]);
  assert.equal(matchAiRecipePreference("بيض مسلوق")?.[0]?.id, "173424");
  assert.equal(matchAiRecipePreference("بيضتين")?.[0]?.id, "171287");
  assert.equal(matchAiRecipePreference("مكوّن غير موجود"), null);
});

test("calculates generated recipe nutrition from USDA references, not model totals", () => {
  const required = matchAiRecipePreference("بيض مع طماطم");
  assert.ok(required);
  const result = validateAiRecipe(recipe, remaining, required, "ar");
  assert.deepEqual(result.recipe.totals, {
    calories: 205,
    protein: 13.5,
    carbs: 4.6,
    fat: 14.7,
  });
  assert.equal(result.recipe.ingredients[0].sourceId, "USDA-FDC-171287");
  assert.equal(result.recipe.servings, 1);
});

test("rejects recipes that omit a required ingredient, exceed targets, or invent a food ID", () => {
  const required = matchAiRecipePreference("بيض مع طماطم");
  assert.ok(required);
  assert.throws(
    () => validateAiRecipe({ ...recipe, ingredients: recipe.ingredients.slice(1) }, remaining, required, "ar"),
    InvalidAiRecipeError,
  );
  assert.throws(
    () => validateAiRecipe({
      ...recipe,
      ingredients: [{ foodId: "not-usda", grams: 100 }, ...recipe.ingredients.slice(1)],
    }, remaining, required, "ar"),
    InvalidAiRecipeError,
  );
  assert.throws(
    () => validateAiRecipe(recipe, { ...remaining, calories: 100 }, required, "ar"),
    InvalidAiRecipeError,
  );
});

test("imports and adapts a recipe using only USDA reference values", () => {
  const egg = matchAiRecipePreference("بيض")?.[0];
  const tomato = matchAiRecipePreference("طماطم")?.[0];
  assert.ok(egg);
  assert.ok(tomato);
  const result = validateAiRecipeImport({
    title: "بيض بالطماطم",
    summary: "تعديل مبسط للوصفة.",
    originalIngredients: [
      { foodId: egg.id, grams: 100 },
      { foodId: tomato.id, grams: 100 },
    ],
    ingredients: [
      { foodId: egg.id, grams: 80 },
      { foodId: tomato.id, grams: 100 },
    ],
    steps: ["اخلط المكونات.", "اطهها حتى تنضج."],
  }, 2, ["lighter"], [], "ar");
  assert.equal(result.recipe.servings, 2);
  assert.equal(result.recipe.ingredients[0].sourceId, `USDA-FDC-${egg.id}`);
  assert.ok(result.recipe.originalTotals.calories > result.recipe.totals.calories);
  assert.deepEqual(result.recipe.changes, [`تعديل كمية ${result.recipe.ingredients[0].name} من 100 إلى 80 غ`]);
  assert.match(result.recipe.safetyNote, /تقديرية/);
});

test("rejects an adapted recipe that matches a selected allergy", () => {
  const egg = matchAiRecipePreference("بيض")?.[0];
  const tomato = matchAiRecipePreference("طماطم")?.[0];
  const milk = aiRecipeFoodOptions("ar").find((food) => /حليب|لبن|جبن|زبادي|قشطة|كريمة|زبدة/.test(food.name));
  assert.ok(egg);
  assert.ok(tomato);
  assert.ok(milk);
  assert.throws(() => validateAiRecipeImport({
    title: "وصفة",
    summary: "وصفة اختبار.",
    originalIngredients: [
      { foodId: egg.id, grams: 100 },
      { foodId: tomato.id, grams: 100 },
    ],
    ingredients: [
      { foodId: egg.id, grams: 100 },
      { foodId: milk.id, grams: 100 },
    ],
    steps: ["خطوة أولى.", "خطوة ثانية."],
  }, 1, [], ["dairy"], "ar"), InvalidAiRecipeError);
});
