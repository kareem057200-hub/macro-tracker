type ObjectValue = Record<string, any>;
function record(value: unknown): ObjectValue {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('بيانات الوصفة غير صالحة.');
  return value as ObjectValue;
}
function text(value: unknown, max: number, empty = false): string {
  if (typeof value !== 'string' || value.length > max || (!empty && !value.trim())) throw new Error('اسم أو ملاحظات الوصفة غير صالحة.');
  return value.trim();
}
function positive(value: unknown, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0 || value > max) throw new Error('كميات الوصفة غير صالحة.');
  return value;
}
const nutrients = ['calories', 'protein', 'carbs', 'fat'] as const;
export function sanitizeSharedRecipe(input: unknown): Record<string, unknown> {
  const data = record(input);
  const definition = record(data.recipe);
  const servings = positive(definition.servings, 1000);
  const yieldGrams = positive(definition.yieldGrams, 100000);
  if (!Array.isArray(definition.ingredients) || !definition.ingredients.length || definition.ingredients.length > 100)
    throw new Error('أضف من مكوّن واحد إلى 100 مكوّن لكل وصفة.');
  const ids = new Set<string>();
  const totals = { calories: 0, protein: 0, carbs: 0, fat: 0 };
  const ingredients = definition.ingredients.map((raw: unknown) => {
    const item = record(raw);
    const id = text(item.id, 160);
    if (ids.has(id)) throw new Error('معرّف مكوّن مكرر.');
    ids.add(id);
    const source = record(item.food);
    const amount = positive(item.amount, 100000);
    if (!['manual', 'Open Food Facts'].includes(source.source) ||
      (source.nutritionBasis !== undefined && !['100g', '100ml'].includes(source.nutritionBasis)))
      throw new Error('مصدر أو وحدة المكوّن غير صالح.');
    const food: ObjectValue = {
      id: text(source.id, 160), name: text(source.name, 180), brand: text(source.brand ?? '', 180, true),
      source: source.source, nutritionBasis: source.nutritionBasis ?? '100g', nutritionComplete: true,
      nutritionIsApproximate: source.nutritionIsApproximate === true,
      nutritionConfidence: source.nutritionConfidence === 'low' ? 'low' : 'medium',
    };
    for (const key of nutrients) {
      const n = source[key];
      if (typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n > (key === 'calories' ? 1200 : 100))
        throw new Error('القيم الغذائية للمكوّن غير صالحة.');
      food[key] = n;
      totals[key] += n * amount / 100;
    }
    return { id, food, amount };
  });
  const per100 = Object.fromEntries(nutrients.map(key => [key, totals[key] * 100 / yieldGrams]));
  if (nutrients.some(key => per100[key] > (key === 'calories' ? 1200 : 100)))
    throw new Error('راجع الوزن النهائي للطبخة.');
  return {
    id: text(data.id, 160), name: text(data.name, 120), brand: 'وصفاتي', source: 'manual',
    ...per100, nutritionBasis: '100g', nutritionComplete: true,
    nutritionIsApproximate: ingredients.some(i => i.food.nutritionIsApproximate || i.food.nutritionConfidence === 'low'),
    nutritionConfidence: 'low',
    recipe: { ingredients, servings, yieldGrams, notes: text(definition.notes ?? '', 2000, true) },
  };
}
export function sanitizeCollectionRecipes(inputs: unknown[]) {
  const ids = new Set();
  return inputs.map(input => {
    const recipe = sanitizeSharedRecipe(input);
    if (ids.has(recipe.id)) throw new Error('الوصفة مكررة في المجموعة.');
    ids.add(recipe.id);
    return recipe;
  });
}
