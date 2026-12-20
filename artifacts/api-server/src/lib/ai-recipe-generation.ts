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

const importAllergyTerms: Record<string, RegExp> = {
  gluten: /gluten|wheat|barley|rye|durum|semolina|bulgur|gluten|قمح|شعير|جاودار|سميد|برغل|جلوتين/i,
  wheat: /wheat|durum|semolina|flour|bread|قمح|دقيق|طحين|خبز|سميد/i,
  dairy: /milk|cream|butter|cheese|yogurt|yoghurt|whey|casein|حليب|لبن|زبادي|قشطة|كريمة|زبدة|جبن|مصل/i,
  nuts: /peanut|almond|cashew|walnut|pistachio|hazelnut|pecan|nut|فول سوداني|لوز|كاجو|جوز|فستق|بندق|مكسرات/i,
};

function importFoodHasAllergy(food: (typeof referenceFoods)[number], allergies: string[]) {
  const searchable = normalizeFoodText([food.name, ...food.aliases].join(" "));
  return allergies.some((key) => {
    const pattern = importAllergyTerms[key];
    return Boolean(pattern && pattern.test(searchable));
  });
}

function importTotalsFor(
  values: unknown,
  language: AppLanguage,
  allergies: string[],
  rejectAllergens: boolean,
) {
  if (!Array.isArray(values) || values.length < 2 || values.length > 20) {
    throw new InvalidAiRecipeError("Invalid imported recipe ingredients");
  }
  const totals = { calories: 0, protein: 0, carbs: 0, fat: 0 };
  let totalGrams = 0;
  const ingredients = values.map((candidate) => {
    if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
      throw new InvalidAiRecipeError("Invalid imported ingredient");
    }
    const item = candidate as Record<string, unknown>;
    const foodId = typeof item.foodId === "string" ? item.foodId : "";
    const food = referenceFoods.find((reference) => reference.id === foodId);
    const grams = item.grams;
    if (!food || typeof grams !== "number" || !Number.isFinite(grams) || grams < 1 || grams > 2000) {
      throw new InvalidAiRecipeError("Unknown imported food or amount");
    }
    if (rejectAllergens && importFoodHasAllergy(food, allergies)) {
      throw new InvalidAiRecipeError("Adapted recipe contains a selected allergy trigger");
    }
    totalGrams += grams;
    totals.calories += food.calories * grams / 100;
    totals.protein += food.protein * grams / 100;
    totals.carbs += food.carbs * grams / 100;
    totals.fat += food.fat * grams / 100;
    const micros = referenceMicronutrientsById[food.id];
    const preparation = cleanText(item.preparation, 120);
    return {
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
    };
  });
  if (totalGrams > 10000) throw new InvalidAiRecipeError("Imported recipe is too large");
  return {
    ingredients,
    totals: {
      calories: Math.round(totals.calories),
      protein: round(totals.protein, 1),
      carbs: round(totals.carbs, 1),
      fat: round(totals.fat, 1),
    },
  };
}

function describeImportChanges(
  original: ReturnType<typeof importTotalsFor>["ingredients"],
  adapted: ReturnType<typeof importTotalsFor>["ingredients"],
  language: AppLanguage,
) {
  const originalById = new Map<string, number>();
  const adaptedById = new Map<string, number>();
  for (const item of original) originalById.set(item.foodId, (originalById.get(item.foodId) ?? 0) + item.grams);
  for (const item of adapted) adaptedById.set(item.foodId, (adaptedById.get(item.foodId) ?? 0) + item.grams);
  const names = new Map<string, string>([...original, ...adapted].map((item) => [item.foodId, item.name]));
  const ids = new Set([...originalById.keys(), ...adaptedById.keys()]);
  const changes: string[] = [];
  for (const id of ids) {
    const before = originalById.get(id) ?? 0;
    const after = adaptedById.get(id) ?? 0;
    if (before === after) continue;
    const name = names.get(id) ?? (language === "en" ? "Ingredient" : "مكوّن");
    if (before === 0) {
      changes.push(language === "en" ? `Added ${name} (${round(after, 1)} g)` : `أُضيف ${name} (${round(after, 1)} غ)`);
    } else if (after === 0) {
      changes.push(language === "en" ? `Removed ${name} (${round(before, 1)} g)` : `أُزيل ${name} (${round(before, 1)} غ)`);
    } else {
      changes.push(language === "en"
        ? `Adjusted ${name} from ${round(before, 1)} g to ${round(after, 1)} g`
        : `تعديل كمية ${name} من ${round(before, 1)} إلى ${round(after, 1)} غ`);
    }
  }
  return changes.length
    ? changes.slice(0, 20).map((change) => change.slice(0, 180))
    : [language === "en" ? "No ingredient amounts changed." : "لم تتغير كميات المكونات."];
}

/**
 * Recalculates both versions from checked USDA references. User-selected
 * allergen names are checked against the adapted ingredients, but this cannot
 * detect label errors or cross-contamination.
 */
export function validateAiRecipeImport(
  raw: unknown,
  servings: number,
  selectedPreferences: string[],
  allergies: string[],
  language: AppLanguage,
) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new InvalidAiRecipeError("Invalid imported recipe object");
  }
  const input = raw as Record<string, unknown>;
  const title = cleanText(input.title, 100);
  const summary = cleanText(input.summary, 280);
  const stepsInput = Array.isArray(input.steps) ? input.steps : [];
  if (!title || !summary || !Number.isInteger(servings) || servings < 1 || servings > 12 || stepsInput.length < 2 || stepsInput.length > 8) {
    throw new InvalidAiRecipeError("Invalid imported recipe content");
  }
  const forcedAllergies = new Set<string>(allergies);
  if (selectedPreferences.includes("gluten_free")) forcedAllergies.add("gluten");
  if (selectedPreferences.includes("wheat_free")) forcedAllergies.add("wheat");
  if (selectedPreferences.includes("dairy_free")) forcedAllergies.add("dairy");
  if (selectedPreferences.includes("nut_free")) forcedAllergies.add("nuts");
  const original = importTotalsFor(input.originalIngredients, language, [], false);
  const adapted = importTotalsFor(input.ingredients, language, [...forcedAllergies], true);
  const steps = stepsInput.map((step) => cleanText(step, 180));
  if (steps.some((step) => !step)) throw new InvalidAiRecipeError("Invalid imported recipe step");
  return {
    recipe: {
      title,
      summary,
      servings,
      ingredients: adapted.ingredients,
      originalTotals: original.totals,
      totals: adapted.totals,
      steps: steps as string[],
      changes: describeImportChanges(original.ingredients, adapted.ingredients, language),
      safetyNote: language === "en"
        ? "Amounts and original nutrition are estimates from the pasted text. Values are recalculated from USDA references for listed ingredients only. Check package labels and cross-contamination; this filter cannot guarantee allergen safety."
        : "الكميات وقيم الوصفة الأصلية تقديرية من النص الملصوق. أُعيد حساب القيم من مراجع USDA للمكونات المدرجة فقط. راجع الملصق والتلوث العرضي؛ هذا الفلتر لا يضمن السلامة من الحساسية.",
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
