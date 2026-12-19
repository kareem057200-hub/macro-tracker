import { referenceFoodDisplayName, normalizeFoodText, referenceFoods } from "./reference-nutrition";
import { referenceMicronutrientsById } from "./reference-food-micros";
import type { AppLanguage } from "./request-language";

export type AiRecipeRemaining = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

export class InvalidAiRecipeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidAiRecipeError";
  }
}

// Recipe preferences may be broad ("egg"), but food logging still requires a
// preparation-specific alias. Keep these broader matches local to this flow.
const recipeOnlyAliases: Record<string, string[]> = {
  "171287": ["بيض", "البيض", "بيضة", "بيضتين", "بيضتان", "egg", "eggs"],
};

const cleanText = (value: unknown, maxLength: number): string | null => {
  if (typeof value !== "string") return null;
  const text = value.trim().slice(0, maxLength);
  return text || null;
};

const round = (value: number, digits: number) => {
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
};

function splitPreference(preference: string): string[] {
  return normalizeFoodText(preference)
    .split(/,|،|;|\+|\s+مع\s+|\s+و\s+|\s+و(?=\S)|\s+(?:and|with)\s+/)
    .map((part) => part.trim().replace(/^(?:أريد|ابغى|أحب|الوصفة|وجبة|فيها|تكون)\s+/, ""))
    .filter(Boolean);
}

/**
 * Match the user's requested ingredient to a checked USDA reference. Unknown
 * ingredients are rejected rather than silently replaced with a different food.
 */
export function matchAiRecipePreference(preference: string) {
  if (!preference.trim()) return [];
  const parts = splitPreference(preference);
  if (!parts.length || parts.length > 4) return null;
  const matched: (typeof referenceFoods)[number][] = [];
  for (const part of parts) {
    const normalizedPart = normalizeFoodText(part);
    const candidates = referenceFoods
      .map((food) => ({
        food,
        aliases: [...food.aliases, food.name, ...(recipeOnlyAliases[food.id] ?? [])]
          .map(normalizeFoodText)
          .filter((alias) => alias.length >= 2 && (
            normalizedPart === alias
            || normalizedPart.includes(` ${alias}`)
            || normalizedPart.includes(`${alias} `)
            || normalizedPart.includes(`${alias}و`)
            || normalizedPart.startsWith(`${alias},`)
          ))
          .sort((a, b) => b.length - a.length),
      }))
      .filter((candidate) => candidate.aliases.length > 0)
      .sort((a, b) => b.aliases[0].length - a.aliases[0].length);
    const food = candidates[0]?.food;
    if (!food) return null;
    if (!matched.some((item) => item.id === food.id)) matched.push(food);
  }
  return matched;
}

export function validateAiRecipe(
  raw: unknown,
  remaining: AiRecipeRemaining,
  preferenceFoods: (typeof referenceFoods)[number][],
  language: AppLanguage,
) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new InvalidAiRecipeError("Invalid recipe object");
  }
  const input = raw as Record<string, unknown>;
  const title = cleanText(input.title, 100);
  const summary = cleanText(input.summary, 280);
  const ingredientsInput = Array.isArray(input.ingredients) ? input.ingredients : [];
  const stepsInput = Array.isArray(input.steps) ? input.steps : [];
  if (!title || !summary || ingredientsInput.length < 2 || ingredientsInput.length > 10 || stepsInput.length < 2 || stepsInput.length > 8) {
    throw new InvalidAiRecipeError("Invalid recipe content");
  }

  const requiredIds = new Set(preferenceFoods.map((food) => food.id));
  const usedIds = new Set<string>();
  const ingredients = [];
  const totals = { calories: 0, protein: 0, carbs: 0, fat: 0 };
  let totalGrams = 0;

  for (const candidate of ingredientsInput) {
    if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
      throw new InvalidAiRecipeError("Invalid recipe ingredient");
    }
    const item = candidate as Record<string, unknown>;
    const foodId = typeof item.foodId === "string" ? item.foodId : "";
    const food = referenceFoods.find((reference) => reference.id === foodId);
    const grams = item.grams;
    if (!food || usedIds.has(foodId) || typeof grams !== "number" || !Number.isFinite(grams) || grams < 5 || grams > 700) {
      throw new InvalidAiRecipeError("Recipe used an unknown food or amount");
    }
    usedIds.add(foodId);
    totalGrams += grams;
    totals.calories += food.calories * grams / 100;
    totals.protein += food.protein * grams / 100;
    totals.carbs += food.carbs * grams / 100;
    totals.fat += food.fat * grams / 100;
    const micros = referenceMicronutrientsById[food.id];
    const preparation = cleanText(item.preparation, 120);
    ingredients.push({
      foodId: food.id,
      name: referenceFoodDisplayName(food, language),
      grams: round(grams, 1),
      calories: food.calories,
      protein: food.protein,
      carbs: food.carbs,
      fat: food.fat,
      fiber: micros?.fiber ?? null,
      sugar: micros?.sugar ?? null,
      sodium: micros?.sodium ?? null,
      potassium: micros?.potassium ?? null,
      portion: food.portion,
      sourceId: `USDA-FDC-${food.id}`,
      sourceUrl: `https://fdc.nal.usda.gov/food-details/${food.id}/nutrients`,
      ...(preparation ? { preparation } : {}),
    });
  }

  if (totalGrams > 1800 || [...requiredIds].some((id) => !usedIds.has(id))) {
    throw new InvalidAiRecipeError("Recipe omitted requested ingredients or is too large");
  }

  const rounded = {
    calories: Math.round(totals.calories),
    protein: round(totals.protein, 1),
    carbs: round(totals.carbs, 1),
    fat: round(totals.fat, 1),
  };
  if (
    rounded.calories > remaining.calories + Math.max(10, remaining.calories * 0.05)
    || rounded.protein > remaining.protein + Math.max(1, remaining.protein * 0.05)
    || rounded.carbs > remaining.carbs + Math.max(2, remaining.carbs * 0.05)
    || rounded.fat > remaining.fat + Math.max(1, remaining.fat * 0.05)
  ) {
    throw new InvalidAiRecipeError("Recipe exceeds remaining nutrition");
  }

  const steps = stepsInput.map((step) => cleanText(step, 500));
  if (steps.some((step) => !step)) throw new InvalidAiRecipeError("Invalid recipe step");
  return {
    recipe: {
      title,
      summary,
      servings: 1 as const,
      ingredients,
      steps: steps as string[],
      totals: rounded,
      safetyNote: language === "en"
        ? "Nutrition is calculated from USDA reference values for the listed amounts; seasonings and optional additions are not included. Cook meat and eggs thoroughly."
        : "الماكروز محسوبة من مراجع USDA للكميات المذكورة؛ التوابل والإضافات الاختيارية غير محسوبة. اطهُ اللحوم والبيض جيدًا.",
    },
  };
}

export function aiRecipeFoodOptions(language: AppLanguage) {
  return referenceFoods.map((food) => ({
    id: food.id,
    name: referenceFoodDisplayName(food, language),
    portion: food.portion,
    calories: food.calories,
    protein: food.protein,
    carbs: food.carbs,
    fat: food.fat,
  }));
}
