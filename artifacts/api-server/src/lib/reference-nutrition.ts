// Separate reference catalog (not merged into Open Food Facts).
// USDA FoodData Central CC0: https://fdc.nal.usda.gov/
// Verified against portal-data/external/{fdcId}; values per 100g edible raw food.
export const referenceFoods = [
  { id: '169928', name: 'خوخ أصفر طازج', aliases: ['خوخ', 'خوخه', 'خوخة', 'peach', 'peaches'], calories: 39, protein: 0.91, carbs: 9.54, fat: 0.25 },
  { id: '171688', name: 'تفاح طازج بالقشر', aliases: ['تفاح', 'تفاحة', 'تفاحه', 'apple', 'apples'], calories: 52, protein: 0.26, carbs: 13.8, fat: 0.17 },
];

export function normalizeFoodText(text: string) {
  return text.toLowerCase().replace(/[٠-٩]/g, n => String('٠١٢٣٤٥٦٧٨٩'.indexOf(n)))
    .replace(/[۰-۹]/g, n => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(n)))
    .replace(/٫/g, '.').replace(/[أإآ]/g, 'ا').replace(/[\u064b-\u065fـ]/g, '').trim();
}

export function referenceNutrition(description: string) {
  const text = normalizeFoodText(description);
  if ((text.match(/\d+(?:\.\d+)?/g)?.length ?? 0) > 1 || /[-+]/.test(text)) return null;
  // Never silently collapse mixtures, cooked foods, juices, brands, or other modifiers.
  const stripped = text.replace(/\b\d+(?:\.\d+)?\s*(?:kg|grams?|g)\b/g, '')
    .replace(/\d+(?:\.\d+)?\s*(?:كيلوغرام|كيلو|كغ|جرام|غرام|غ)(?=$|\s)/g, '')
    .replace(/(^|\s)(?:اكلت|اكل|تناولت|حبة|حبه|طازج|طازجة|نيء|نيئة|raw|fresh)(?=$|\s)/g, ' ')
    .trim().replace(/\s+/g, ' ');
  const food = referenceFoods.find(f => f.aliases.includes(stripped));
  if (!food) return null;
  return {
    status: 'ready' as const, productName: food.name, brand: '', basis: '100g' as const,
    calories: food.calories, protein: food.protein, carbs: food.carbs, fat: food.fat,
    confidence: 'medium' as const, sourceType: 'catalog' as const,
    sourceId: `USDA-FDC-${food.id}`, sourceUrl: `https://fdc.nal.usda.gov/food-details/${food.id}/nutrients`,
    notes: `مرجع USDA FoodData Central رقم ${food.id}، لكل 100 غ من الجزء المأكول الطازج${food.id === '171688' ? ' بالقشر' : ''}. متوسط مرجعي ثابت؛ ليست قياسًا لهذه الثمرة.`,
    missingDetails: [],
  };
}
