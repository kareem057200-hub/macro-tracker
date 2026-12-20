import { displayTranslation } from './translation-runtime';

import type { FoodProduct } from './foods';

export type RecipeIngredient = { id: string; food: FoodProduct; amount: number };
export type RecipeDefinition = {
  ingredients: RecipeIngredient[];
  servings: number;
  yieldGrams: number;
  notes: string;
};
export type RecipeFood = FoodProduct & { recipe: RecipeDefinition };
type Macros = { calories: number; protein: number; carbs: number; fat: number };
type Micronutrients = {
  fiber: number | null;
  sugar: number | null;
  sodium: number | null;
  potassium: number | null;
  iron: number | null;
  vitaminB12: number | null;
  calcium: number | null;
  vitaminD: number | null;
};
const keys = ['calories', 'protein', 'carbs', 'fat'] as const;
const micronutrientKeys = ['fiber', 'sugar', 'sodium', 'potassium', 'iron', 'vitaminB12', 'calcium', 'vitaminD'] as const;
type MicronutrientKey = typeof micronutrientKeys[number];
const positive = (value: number, max: number) => Number.isFinite(value) && value > 0 && value <= max;

export function isRecipeFood(food: FoodProduct): food is RecipeFood {
  const recipe = food.recipe;
  if (!recipe || !Array.isArray(recipe.ingredients) || typeof recipe.notes !== 'string') return false;
  try { calculateRecipe(recipe.ingredients, recipe.servings, recipe.yieldGrams); return true; }
  catch { return false; }
}

export function calculateRecipe(ingredients: RecipeIngredient[], servings: number, yieldGrams: number) {
  if (!Array.isArray(ingredients) || !ingredients.length || ingredients.length > 100)
    throw new Error(displayTranslation('أضف من مكوّن واحد إلى 100 مكوّن.'));
  if (!positive(servings, 1000)) throw new Error(displayTranslation('أدخل عدد حصص أكبر من صفر وحتى 1000.'));
  if (!positive(yieldGrams, 100000)) throw new Error(displayTranslation('أدخل وزن الوصفة بعد التحضير بالغرام، أكبر من صفر وحتى 100000.'));
  const totals: Macros = { calories: 0, protein: 0, carbs: 0, fat: 0 };
  const microTotals = Object.fromEntries(micronutrientKeys.map((key) => [key, 0])) as Record<MicronutrientKey, number>;
  const microKnown = Object.fromEntries(micronutrientKeys.map((key) => [key, true])) as Record<MicronutrientKey, boolean>;
  const ids = new Set<string>();
  for (const item of ingredients) {
    if (!item || typeof item.id !== 'string' || !item.id || ids.has(item.id) ||
      !item.food || typeof item.food.id !== 'string' || typeof item.food.name !== 'string' ||
      !item.food.name.trim() || !positive(item.amount, 100000))
      throw new Error(displayTranslation('راجع اسم وكمية كل مكوّن.'));
    ids.add(item.id);
    if (item.food.nutritionBasis && !['100g', '100ml'].includes(item.food.nutritionBasis))
      throw new Error(displayTranslation('وحدة المكوّن غير صالحة.'));
    for (const key of keys) {
      const value = item.food[key];
      if (!Number.isFinite(value) || value < 0 || value > (key === 'calories' ? 1200 : 100))
        throw new Error(displayTranslation('أكمل القيم الغذائية لكل 100 غ أو 100 مل من مصدر المكوّن.'));
      totals[key] += value * item.amount / 100;
    }
    for (const key of micronutrientKeys) {
      const value = item.food[key];
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        microKnown[key] = false;
      } else if (microKnown[key]) {
        microTotals[key] += value * item.amount / 100;
      }
    }
  }
  const scale = (factor: number): Macros => ({
    calories: totals.calories * factor, protein: totals.protein * factor,
    carbs: totals.carbs * factor, fat: totals.fat * factor,
  });
  const per100 = scale(100 / yieldGrams);
  if (keys.some(key => per100[key] > (key === 'calories' ? 1200 : 100)))
    throw new Error(displayTranslation('وزن الوصفة النهائي صغير جدًا مقارنة بمكوناتها؛ راجع الوزن والقيم.'));
  const scaleMicros = (factor: number): Micronutrients => Object.fromEntries(
    micronutrientKeys.map(key => [
      key,
      microKnown[key] ? Math.round(microTotals[key] * factor * 10000) / 10000 : null,
    ]),
  ) as Micronutrients;
  return { totals, perServing: scale(1 / servings), per100, microTotals: scaleMicros(1), microPerServing: scaleMicros(1 / servings), microPer100: scaleMicros(100 / yieldGrams) };
}

export function makeRecipeFood(id: string, name: string, definition: RecipeDefinition): RecipeFood {
  if (!id || !name.trim() || name.trim().length > 120 || definition.notes.length > 2000)
    throw new Error(displayTranslation('اكتب اسم الوصفة حتى 120 حرفًا وملاحظات حتى 2000 حرف.'));
  const result = calculateRecipe(definition.ingredients, definition.servings, definition.yieldGrams);
  // Copy ingredient nutrition into the recipe; never embed recursive recipes or
  // retain a mutable reference to catalog records.
  const ingredients = definition.ingredients.map(item => {
    const { recipe: _recipe, ...food } = item.food;
    return { id: item.id, amount: item.amount, food: { ...food } };
  });
  const approximate = ingredients.some(item => item.food.nutritionIsApproximate || item.food.nutritionConfidence === 'low');
  return {
    id, name: name.trim(), brand: 'وصفاتي', source: 'manual', ...result.per100,
    ...Object.fromEntries(micronutrientKeys
      .filter(key => result.microPer100[key] !== null)
      .map(key => [key, result.microPer100[key]])),
    nutritionBasis: '100g', nutritionComplete: true, nutritionIsApproximate: approximate,
    nutritionConfidence: approximate ? 'low' : 'medium',
    nutritionConfidenceReason: 'محسوبة من قيم المكونات وكمياتها ووزن الوصفة النهائي الذي أدخلته.',
    serving: `${definition.servings} حصة · ${definition.yieldGrams} غ للوصفة كاملة`,
    recipe: { ...definition, notes: definition.notes.trim(), ingredients },
  };
}

export function recipePortionGrams(recipe: RecipeDefinition, portions: number) {
  if (!positive(portions, 1000)) throw new Error(displayTranslation('أدخل عدد حصص صحيحًا أكبر من صفر.'));
  return recipe.yieldGrams * portions / recipe.servings;
}
