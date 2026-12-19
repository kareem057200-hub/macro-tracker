import type { FoodProduct, FoodSearchProduct } from './foods';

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
  const source = existing ?? (libraryFood && 'calories' in libraryFood ? libraryFood : food);
  const alias = { ...source, name };
  return {
    customFoods: [alias, ...customFoods.filter((saved) => foodAliasKey(saved) !== key)],
    productLibrary: productLibrary.map((saved) =>
      foodAliasKey(saved) === key && saved.name !== name ? { ...saved, name } : saved),
  };
}
