import type { AppLanguage } from './request-language';
import { referenceFoods } from './reference-foods';
import { referenceMicronutrientsById } from './reference-food-micros';
export { referenceFoods } from './reference-foods';

export function referenceFoodDisplayName(food: (typeof referenceFoods)[number], language: AppLanguage): string {
  if (language === 'ar') return food.name;
  const english = food.aliases.find((alias) => /^[A-Za-z][A-Za-z -]*$/.test(alias));
  return english ? english[0].toUpperCase() + english.slice(1) : food.name;
}

export function normalizeFoodText(text: string) {
  return text.toLowerCase().replace(/[٠-٩]/g, n => String('٠١٢٣٤٥٦٧٨٩'.indexOf(n)))
    .replace(/[۰-۹]/g, n => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(n)))
    .replace(/٫/g, '.').replace(/[أإآ]/g, 'ا').replace(/[\u064b-\u065fـ]/g, '').trim().replace(/\s+/g, ' ');
}

const aliases = new Map<string, (typeof referenceFoods)[number]>();
for (const food of referenceFoods) {
  for (const alias of [...food.aliases, food.name]) {
    const normalized = normalizeFoodText(alias);
    aliases.set(normalized, food);
    // Raw/fresh modifiers may only qualify raw records. Never strip preparation
    // words globally: "raw hard boiled egg" must not resolve as a boiled egg.
    if (food.raw) {
      for (const modifier of ['طازج', 'طازجة', 'نيء', 'نيئة', 'raw', 'fresh']) {
        aliases.set(`${modifier} ${normalized}`, food);
        aliases.set(`${normalized} ${modifier}`, food);
      }
    }
  }
}

export function referenceNutrition(description: string, language: AppLanguage = 'ar') {
  let text = normalizeFoodText(description)
    .replace(/^(?:اكلت|اكل|تناولت)\s+/, '')
    .replace(/^حبة\s+|^حبه\s+/, '');
  // One positive mass, at either end. The response remains per 100g;
  // the diary scales the user's entered edible weight exactly once.
  const mass = '(\\d+(?:\\.\\d+)?)\\s*(?:kilograms?|kg|grams?|g|كيلوغرام|كيلو|كغ|جرام|غرام|غ)';
  const leading = text.match(new RegExp(`^${mass}\\s+`));
  const trailing = text.match(new RegExp(`\\s+${mass}$`));
  const quantity = leading ?? trailing;
  if (quantity) {
    if (!Number.isFinite(Number(quantity[1])) || Number(quantity[1]) <= 0) return null;
    text = leading ? text.slice(quantity[0].length) : text.slice(0, -quantity[0].length);
  }
  // Remaining digits, punctuation, units, mixtures and modifiers cannot match.
  text = text.replace(/^ال/, '');
  const food = aliases.get(text);
  if (!food) return null;
  const micros = referenceMicronutrientsById[food.id];
  return {
    status: 'ready' as const, productName: referenceFoodDisplayName(food, language), brand: '', basis: '100g' as const,
    calories: food.calories, protein: food.protein, carbs: food.carbs, fat: food.fat,
    fiber: micros?.fiber ?? null, sugar: micros?.sugar ?? null,
    sodium: micros?.sodium ?? null, potassium: micros?.potassium ?? null,
    confidence: 'medium' as const, sourceType: 'catalog' as const,
    sourceId: `USDA-FDC-${food.id}`, sourceUrl: `https://fdc.nal.usda.gov/food-details/${food.id}/nutrients`,
    notes: language === 'en'
      ? `Fixed USDA FoodData Central (CC0) reference ${food.id}, per 100 g edible portion. Use this value only for the matching preparation and edible portion. This is a stable catalog average, not a measurement of your specific food.`
      : `مرجع USDA FoodData Central (CC0) رقم ${food.id}، لكل 100 غ من الجزء المأكول: ${food.portion}. أدخل وزن الجزء المأكول بهذه الحالة فقط. متوسط مرجعي ثابت؛ ليس قياسًا لهذا الطعام.`,
    missingDetails: [],
  };
}
