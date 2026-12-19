export function stableQuickFoodId(
  name: string,
  sourceId: string | undefined,
  nutrition: { calories: number; protein: number; carbs: number; fat: number; basis: string },
): string {
  const identity = [
    name.trim().normalize('NFKC').toLocaleLowerCase(),
    sourceId?.trim().toLocaleLowerCase() ?? '',
    nutrition.basis,
    nutrition.calories,
    nutrition.protein,
    nutrition.carbs,
    nutrition.fat,
  ].join('|');
  let hash = 2166136261;
  for (let index = 0; index < identity.length; index++) {
    hash = Math.imul(hash ^ identity.charCodeAt(index), 16777619);
  }
  return `quick-food-${(hash >>> 0).toString(36)}`;
}
