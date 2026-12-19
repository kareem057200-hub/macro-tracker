import type { RecipeFood } from '@/lib/recipes';

export type ShoppingCategory = 'protein' | 'produce' | 'dairy' | 'grains' | 'other';
export type ShoppingRecipeSelection = { recipeId: string; servings: number };
export type ShoppingListItem = {
  id: string;
  name: string;
  amount: number;
  unit: 'g' | 'ml';
  category: ShoppingCategory;
};

export const SHOPPING_CATEGORY_ORDER: ShoppingCategory[] = [
  'protein',
  'produce',
  'dairy',
  'grains',
  'other',
];

export function getWeekStartSunday(dateKey: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(date.getTime())
    || date.getFullYear() !== Number(match[1])
    || date.getMonth() !== Number(match[2]) - 1
    || date.getDate() !== Number(match[3])) return null;
  date.setDate(date.getDate() - date.getDay());
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function shoppingCategoryForFood(name: string): ShoppingCategory {
  const text = name.toLocaleLowerCase();
  if (/(chicken|beef|lamb|meat|fish|tuna|salmon|egg|eggs|دجاج|لحم|لحم بقري|لحم غنم|سمك|تونة|سلمون|بيض|عدس|فول|حمص|فاصوليا|tofu|beans|lentil)/i.test(text)) return 'protein';
  if (/(tomato|cucumber|lettuce|spinach|onion|pepper|carrot|potato|broccoli|fruit|apple|banana|orange|vegetable|خضار|طماطم|خيار|خس|سبانخ|بصل|فلفل|جزر|بطاطس|بروكلي|فاكهة|تفاح|موز|برتقال)/i.test(text)) return 'produce';
  if (/(milk|yogurt|yoghurt|cheese|labneh|cream|لبن|حليب|زبادي|جبن|لبنة|قشطة)/i.test(text)) return 'dairy';
  if (/(rice|bread|oat|wheat|pasta|flour|grain|رز|أرز|خبز|شوفان|قمح|مكرونة|معكرونة|دقيق|حبوب)/i.test(text)) return 'grains';
  return 'other';
}

export function buildWeeklyShoppingItems(
  recipes: readonly RecipeFood[],
  selections: readonly ShoppingRecipeSelection[],
  checkedItemIds: readonly string[] = [],
): ShoppingListItem[] {
  const recipeById = new Map(recipes.map((recipe) => [recipe.id, recipe]));
  const totals = new Map<string, ShoppingListItem>();
  const checked = new Set(checkedItemIds);
  for (const selection of selections) {
    const recipe = recipeById.get(selection.recipeId);
    if (!recipe || !Number.isFinite(selection.servings) || selection.servings <= 0) continue;
    const multiplier = selection.servings / recipe.recipe.servings;
    for (const ingredient of recipe.recipe.ingredients) {
      if (!Number.isFinite(ingredient.amount) || ingredient.amount <= 0) continue;
      const unit = ingredient.food.nutritionBasis === '100ml' ? 'ml' : 'g';
      const id = `${ingredient.food.id}:${unit}`;
      const current = totals.get(id);
      if (current) current.amount += ingredient.amount * multiplier;
      else totals.set(id, {
        id,
        name: ingredient.food.name.trim(),
        amount: ingredient.amount * multiplier,
        unit,
        category: shoppingCategoryForFood(ingredient.food.name),
      });
    }
  }
  return [...totals.values()]
    .map((item) => ({ ...item, amount: Math.round(item.amount * 10) / 10 }))
    .sort((a, b) =>
      SHOPPING_CATEGORY_ORDER.indexOf(a.category) - SHOPPING_CATEGORY_ORDER.indexOf(b.category)
      || Number(checked.has(a.id)) - Number(checked.has(b.id))
      || a.name.localeCompare(b.name),
    );
}

