export type MealRecommendationFood = {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  recipe: boolean;
};

export type MealRecommendationRemaining = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

export type ValidatedMealRecommendation = {
  title: string;
  reason: string;
  items: Array<{ foodId: string; grams: number }>;
  totals: MealRecommendationRemaining;
};

const record = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;

function cleanText(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const result = value.trim().slice(0, maxLength);
  return result.length > 0 ? result : null;
}

function round(value: number, digits: number): number {
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
}

function staysWithin(value: number, remaining: number, tolerance: number): boolean {
  return value <= remaining + tolerance;
}

/**
 * Model output contains only IDs and portions. Nutrition is recalculated from
 * the exact food values supplied by the app; model-written nutrient numbers
 * are never accepted.
 */
export function validateMealRecommendations(
  raw: unknown,
  foods: MealRecommendationFood[],
  remaining: MealRecommendationRemaining,
): ValidatedMealRecommendation[] {
  const payload = record(raw);
  if (!payload || !Array.isArray(payload.suggestions)) throw new Error("Invalid recommendation response");
  const foodById = new Map(foods.map((food) => [food.id, food]));
  const accepted: ValidatedMealRecommendation[] = [];

  for (const candidate of payload.suggestions.slice(0, 3)) {
    const suggestion = record(candidate);
    if (!suggestion || !Array.isArray(suggestion.items) || suggestion.items.length < 1 || suggestion.items.length > 4) continue;
    const title = cleanText(suggestion.title, 100);
    const reason = cleanText(suggestion.reason, 240);
    if (!title || !reason) continue;

    const seenIds = new Set<string>();
    const items: ValidatedMealRecommendation["items"] = [];
    const totals: MealRecommendationRemaining = { calories: 0, protein: 0, carbs: 0, fat: 0 };
    let gramsTotal = 0;
    let valid = true;
    for (const candidateItem of suggestion.items) {
      const item = record(candidateItem);
      const foodId = typeof item?.foodId === "string" ? item.foodId : "";
      const grams = item?.grams;
      const food = foodById.get(foodId);
      if (!food || seenIds.has(foodId) || typeof grams !== "number" || !Number.isFinite(grams) || grams < 10 || grams > 1000) {
        valid = false;
        break;
      }
      seenIds.add(foodId);
      gramsTotal += grams;
      items.push({ foodId, grams: round(grams, 1) });
      totals.calories += food.calories * grams / 100;
      totals.protein += food.protein * grams / 100;
      totals.carbs += food.carbs * grams / 100;
      totals.fat += food.fat * grams / 100;
    }
    if (!valid || gramsTotal > 1800) continue;

    const rounded = {
      calories: Math.round(totals.calories),
      protein: round(totals.protein, 1),
      carbs: round(totals.carbs, 1),
      fat: round(totals.fat, 1),
    };
    if (
      !staysWithin(rounded.calories, remaining.calories, 10) ||
      !staysWithin(rounded.protein, remaining.protein, Math.max(1, remaining.protein * 0.05)) ||
      !staysWithin(rounded.carbs, remaining.carbs, Math.max(2, remaining.carbs * 0.05)) ||
      !staysWithin(rounded.fat, remaining.fat, Math.max(1, remaining.fat * 0.05))
    ) continue;

    accepted.push({ title, reason, items, totals: rounded });
  }

  if (!accepted.length) throw new Error("No valid recommendation matches remaining nutrition");
  return accepted;
}
