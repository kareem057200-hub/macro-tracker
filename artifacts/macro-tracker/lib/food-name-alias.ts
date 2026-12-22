import type { FoodProduct, FoodSearchProduct } from './foods';

const BUILT_IN_FOOD_SEARCH_ALIASES: Record<string, string[]> = {
  'SAUDI-SFCT-2026-CHICKEN-KABSA': ['كبسه دجاج', 'رز كبسة دجاج', 'kabsa chicken', 'chicken kabsah'],
  'SAUDI-SFCT-2026-LAMB-KABSA': ['كبسه لحم', 'رز كبسة لحم', 'kabsa meat', 'lamb kabsah', 'machboos meat'],
  'SAUDI-FRONTIERS-2025-CHICKEN-MANDI': ['مندي دجاج', 'رز مندي', 'chicken mandi', 'mandi rice'],
  'SAUDI-SFCT-2026-BUKHARI-CHICKEN': ['بخاري دجاج', 'رز بخاري', 'bukhari chicken', 'bukhari rice'],
  'SAUDI-SFCT-2026-BUKHARI-MEAT': ['بخاري لحم', 'رز بخاري لحم', 'bukhari meat'],
  'SAUDI-USDA-ROASTED-CHICKEN-MADHBI': ['مضبي دجاج', 'مظبي', 'مضبي', 'chicken madhbi', 'madbi chicken'],
  'SAUDI-USDA-SHAWARMA-ESTIMATE': ['شاورما', 'شاورما دجاج', 'ساندوتش شاورما', 'chicken shawarma', 'shawarma sandwich'],
  'SAUDI-USDA-FOUL-ESTIMATE': ['فول', 'فول مدمس', 'فول بالزيت', 'ful medames', 'foul mudammas'],
  'SAUDI-USDA-TAMEES-BREAD-PROXY': ['تميس', 'خبز تميس', 'خبز تنور', 'tamees', 'tameez', 'tannour bread'],
  'SAUDI-RECIPE-SHAKSHUKA': ['شكشوكه', 'بيض بالطماطم', 'بيض بالبندورة', 'shakshuka', 'shakshouka'],
  'SAUDI-FRONTIERS-2025-MASOUB': ['مصوب', 'معصوب', 'masoub', 'masoob'],
  'SAUDI-FRONTIERS-2025-AREEKA': ['عريكه', 'عريكة جنوبية', 'areekah', 'areeka'],
  'SAUDI-USDA-HUMMUS-ESTIMATE': ['حمص', 'حمص بالطحينه', 'حمص بطحينة', 'hummus', 'hommos'],
  'SAUDI-SFCT-2026-CHICKEN-MUTABBAQ': ['مطبق', 'مطبق دجاج', 'مطابق', 'mutabbaq', 'mutabak', 'matabaq'],
  'SAUDI-SFCT-2026-MEAT-MUTABBAQ': ['مطبق', 'مطبق لحم', 'مطابق لحم', 'mutabbaq meat'],
  'SAUDI-BAHRAIN-2025-MUTABAL': ['متبل', 'متبل باذنجان', 'بابا غنوج', 'mutabal', 'moutabal', 'baba ghanoush'],
  'SAUDI-ESTIMATE-TAHINI-SALAD': ['طحينه', 'سلطة طحينة', 'طحينية', 'tahini salad', 'tahina salad'],
};

export function builtInFoodSearchAliases(food: { id?: string }): string[] {
  return food.id ? BUILT_IN_FOOD_SEARCH_ALIASES[food.id] ?? [] : [];
}

export function normalizeFoodDisplayName(value: string): string | null {
  const name = value.normalize('NFC').replace(/\s+/gu, ' ').trim();
  if (!name || name.length > 120 || /[\u0000-\u001f\u007f]/u.test(name)) return null;
  return name;
}

export function foodAliasKey(food: { id: string; barcode?: string }): string {
  return food.barcode?.trim() || food.id;
}

export function withSavedFoodName<T extends FoodSearchProduct>(
  food: T,
  customFoods: FoodProduct[],
): T {
  const key = foodAliasKey(food);
  const alias = customFoods.find((saved) => foodAliasKey(saved) === key);
  return alias && alias.name !== food.name ? { ...food, name: alias.name } as T : food;
}

export function saveFoodNameAlias(
  food: FoodProduct,
  name: string,
  customFoods: FoodProduct[],
  productLibrary: FoodSearchProduct[],
): { customFoods: FoodProduct[]; productLibrary: FoodSearchProduct[] } {
  const key = foodAliasKey(food);
  const existing = customFoods.find((saved) => foodAliasKey(saved) === key);
  const libraryFood = productLibrary.find((saved) => foodAliasKey(saved) === key);
  const source = existing ?? (libraryFood && libraryFood.nutritionComplete !== false ? libraryFood : food);
  const alias = { ...source, name };
  return {
    customFoods: [alias, ...customFoods.filter((saved) => foodAliasKey(saved) !== key)],
    productLibrary: productLibrary.map((saved) =>
      foodAliasKey(saved) === key && saved.name !== name ? { ...saved, name } : saved),
  };
}
