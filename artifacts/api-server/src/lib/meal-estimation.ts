import { createHash } from 'node:crypto';
import { referenceFoodDisplayName } from './reference-nutrition';
import { referenceMicronutrientsById } from './reference-food-micros';
import type { AppLanguage } from './request-language';
import { normalizeFoodText, referenceFoods } from './reference-nutrition';

type Unit = 'portion' | 'g' | 'spoon' | 'cup' | 'plate';
export type MealPart = { id: string; quantity: number; unit: Unit };
export function parseMealRecipe(value: unknown): MealPart[] {
  if (!value || typeof value !== 'object' || !('items' in value) || !Array.isArray(value.items)
    || value.items.length > 12) throw new Error('Invalid meal response');
  return value.items.map((item: unknown) => {
    if (!item || typeof item !== 'object' || !('id' in item) || typeof item.id !== 'string'
      || !('quantity' in item) || typeof item.quantity !== 'number' || !Number.isFinite(item.quantity)
      || item.quantity <= 0 || item.quantity > 10000 || !('unit' in item)
      || !['g', 'portion', 'spoon', 'cup', 'plate'].includes(String(item.unit))) throw new Error('Invalid meal item');
    return { id: item.id, quantity: item.quantity, unit: item.unit as Unit };
  });
}
export function sanitizeMealFoodNames(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const names: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const name = item.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 60);
    const key = normal(name);
    if (!name || !key || seen.has(key)) continue;
    seen.add(key);
    names.push(name);
    if (names.length === 12) break;
  }
  return names;
}
const normal = (text: string) => normalizeFoodText(text).replace(/ة/g, 'ه').replace(/ى/g, 'ي');
// Household weights are explicit APP ASSUMPTIONS, not measured weights or
// USDA-certified serving sizes. Nutrients, separately, come from USDA records.
const assumptions: Record<string, { grams: number; aliases: string[]; spoon?: number; cup?: number; plate?: number }> = {
  '173424': { grams: 50, aliases: ['بيض', 'بيضه', 'بيضات', 'بيض مسلوق', 'بيض مسلوقه', 'بيضه مسلوقه', 'بيضات مسلوقه', 'بيض مسلوق كامل', 'بيضه مسلوقه كامله'] },
  '172183': { grams: 33, cup: 243, aliases: ['بياض بيض', 'بياض البيض', 'بياض بيضه', 'بياض بيضه نيء', 'زلال بيض', 'زلال البيض', 'egg white', 'egg whites'] },
  '169098': { grams: 248, cup: 248, aliases: ['عصير برتقال', 'عصير البرتقال', 'orange juice'] },
  '173933': { grams: 248, cup: 248, aliases: ['عصير تفاح', 'عصير التفاح', 'apple juice'] },
  '171265': { grams: 244, cup: 244, spoon: 15, aliases: ['حليب كامل الدسم', 'حليب كامل', 'whole milk', 'full fat milk'] },
  '167762': { grams: 12, cup: 144, aliases: ['فراولة', 'فراوله', 'فراولات', 'strawberry', 'strawberries'] },
  '170457': { grams: 123, cup: 180, aliases: ['طماطم', 'بندورة', 'طماطم حمراء', 'tomato', 'tomatoes'] },
  '168409': { grams: 104, cup: 104, aliases: ['خيار', 'الخيار', 'خيار بالقشر', 'cucumber', 'cucumbers'] },
  '168191': { grams: 24, aliases: ['تمر مجدول', 'تمر مدجول', 'تمرة مجدول', 'medjool date', 'medjool dates'] },
  '173904': { grams: 27, cup: 81, aliases: ['شوفان', 'شوفان جاف', 'oats', 'dry oats', 'rolled oats'] },
  '169593': { grams: 5.4, spoon: 5.4, cup: 86, aliases: [] },
  '173180': { grams: 32, aliases: ['سكوب بروتين', 'مكيال بروتين', 'سكوب واي بروتين', 'مكيال واي بروتين', 'scoop of whey protein', 'scoop protein powder'] },
  '171688': { grams: 182, aliases: [] },
  '173944': { grams: 118, aliases: [] },
  '169097': { grams: 131, aliases: [] },
  '169928': { grams: 150, aliases: [] },
  '169910': { grams: 200, aliases: [] },
  '169949': { grams: 66, aliases: [] },
  '168162': { grams: 8, aliases: [] },
  '169134': { grams: 282, cup: 87, aliases: [] },
  '168153': { grams: 69, cup: 180, aliases: [] },
  '169118': { grams: 178, cup: 161, aliases: [] },
  '169124': { grams: 84, cup: 165, aliases: [] },
  '167765': { grams: 286, cup: 152, plate: 286, aliases: [] },
  '171711': { grams: 148, cup: 148, aliases: [] },
  '171706': { grams: 100, cup: 230, aliases: [] },
  '170379': { grams: 91, cup: 91, aliases: [] },
  '170108': { grams: 119, cup: 149, aliases: [] },
  '169291': { grams: 196, cup: 124, aliases: [] },
  '171267': { grams: 244, cup: 244, aliases: [] },
  '169704': { grams: 195, cup: 195, plate: 250, aliases: [] },
  '169737': { grams: 140, cup: 140, aliases: [] },
  '172421': { grams: 198, cup: 198, aliases: [] },
  '173757': { grams: 164, cup: 164, aliases: [] },
  '168917': { grams: 185, cup: 185, aliases: [] },
  '174916': { grams: 60, aliases: [] },
  '170567': { grams: 28, aliases: [] },
  '172458': { grams: 16, spoon: 16, aliases: [] },
  '170393': { grams: 61, aliases: [] },
  '168878': { grams: 250, spoon: 15, cup: 158, plate: 250, aliases: ['رز', 'ارز', 'رز ابيض', 'ارز ابيض', 'ارز مطبوخ', 'رز مطبوخ', 'رز ابيض مطبوخ', 'ارز ابيض مطبوخ'] },
  '171477': { grams: 150, aliases: ['دجاج', 'صدر دجاج', 'دجاج مشوي', 'صدر دجاج مشوي', 'صدر دجاج مطبوخ'] },
  '173709': { grams: 100, aliases: ['تونه', 'تونا', 'سمك تونه', 'تونه بالماء', 'تونه معلبه'] },
  '173708': { grams: 100, aliases: ['تونه بالزيت'] },
  '171413': { grams: 14, spoon: 14, aliases: ['زيت'] },
  '172686': { grams: 28, aliases: ['خبز', 'شريحه خبز', 'توست', 'شريحه توست', 'خبز توست', 'toast', 'toast bread'] },
};
export const mealReferences = referenceFoods.map(food => ({
  ...food, grams: assumptions[food.id]?.grams ?? 100,
  spoon: assumptions[food.id]?.spoon, cup: assumptions[food.id]?.cup, plate: assumptions[food.id]?.plate,
  mealAliases: [...food.aliases, food.name, ...(assumptions[food.id]?.aliases ?? [])].map(normal),
}));

// Descriptors that qualify the same raw food instead of naming another ingredient.
// Keep this limited to raw references so "red rice" cannot resolve to white rice.
const rawFoodDescriptors = new Set([
  'اخضر', 'خضراء', 'خضرا', 'احمر', 'حمراء', 'حمرا', 'اصفر', 'صفراء', 'صفرا',
  'كبير', 'كبيره', 'صغير', 'صغيره', 'متوسط', 'متوسطه', 'طازج', 'طازجه', 'ناضج', 'ناضجه', 'حلو', 'حلوه',
  'green', 'red', 'yellow', 'large', 'big', 'small', 'medium', 'fresh', 'ripe', 'sweet',
]);

/** Resolve an exact alias or a raw-food alias qualified only by variety descriptors. */
export function referenceForMealFoodName(name: string) {
  const text = normal(name);
  const key = text.replace(/^ال/, '');
  const exact = mealReferences.find(food => food.mealAliases.includes(key));
  if (exact) return exact;

  const tokens = text.split(' ').map(token => token.replace(/^ال/, '')).filter(Boolean);
  if (tokens.length < 2) return null;
  return mealReferences.find(food => food.raw === true && food.mealAliases.some(alias => {
    const aliasTokens = alias.split(' ').map(token => token.replace(/^ال/, ''));
    if (!aliasTokens.every(token => tokens.includes(token))) return false;
    const remainder = tokens.filter(token => !aliasTokens.includes(token));
    return remainder.length > 0 && remainder.every(token => rawFoodDescriptors.has(token));
  })) ?? null;
}

/** Remove a described variant only when its reference is already counted. */
export function dropNamesCoveredByReferences(names: string[], matchedReferenceIds: Set<string>): string[] {
  return names.filter(name => {
    const reference = referenceForMealFoodName(name);
    return !(reference && matchedReferenceIds.has(reference.id));
  });
}

const massPattern = /(\d+(?:\.\d+)?)\s*(كيلوغرام|كيلو|كغ|kg|جرام|غرام|غ|grams?|g)(?=$|\s)/gi;
export function explicitMealMass(text: string): number | null {
  const matches = [...normal(text).matchAll(massPattern)];
  if (matches.length !== 1) return null;
  const amount = Number(matches[0][1]) * (/كيلو|كغ|kg/i.test(matches[0][2]) ? 1000 : 1);
  return amount > 0 && amount <= 10000 ? amount : null;
}

/**
 * The model may choose only a close-looking catalog record for a food that
 * does not have a matching reference. Block known high-impact substitutions
 * when the user gave a more specific meat type or fat percentage.
 */
export function incompatibleMealReferenceIds(description: string, parts: MealPart[]): Set<string> {
  const text = normal(description);
  const asksForVeal = /لحم\s*عجل|بتلو|\bveal\b/.test(text);
  const percentages = [...text.matchAll(/(\d+(?:\.\d+)?)\s*(?:%|٪|بالمئه|percent)/g)]
    .map(match => Number(match[1]));
  const groundBeefIds = new Set(['174030', '171794']);
  const hasSpecificPercentage = percentages.length > 0;
  return new Set(parts
    .filter(part => groundBeefIds.has(part.id)
      && (asksForVeal || (hasSpecificPercentage && percentages.some(value => value !== 90 && value !== 10))))
    .map(part => part.id));
}

export function unsupportedRequestedFoodName(description: string): string | null {
  const match = description.match(/(?:لحم\s*)?(?:عجل|بتلو|veal)[^،,;+؛\n]{0,60}/i);
  return match?.[0]?.trim().replace(/^[و\s]+/, '').slice(0, 60) || null;
}

export function parseMealText(description: string): MealPart[] | null {
  const chunks = normal(description).replace(/^(?:اكلت|تناولت|هذه|هذا)\s+/, '')
    .split(/\s+مع\s+|\s+و\s+|\s*\+\s*/)
    .flatMap(chunk => {
      // Split a waw-attached conjunction only when its suffix is a known food.
      // Otherwise words such as "واي بروتين" and "ورق عنب" would be corrupted.
      const attached = chunk.match(/^(.*\S)\s+و(\S.*)$/);
      if (!attached) return [chunk];
      const suffix = attached[2].replace(/^ال/, '');
      return mealReferences.some(food => food.mealAliases.includes(suffix))
        ? [attached[1], attached[2]]
        : [chunk];
    });
  if (!chunks.length || chunks.length > 12) return null;
  const parts: MealPart[] = [];
  for (let text of chunks) {
    let quantity = 1;
    let unit: Unit = 'portion';
    const masses = [...text.matchAll(massPattern)];
    if (masses.length > 1) return null;
    if (masses.length) {
      quantity = explicitMealMass(text) ?? 0;
      unit = 'g';
      text = text.replace(masses[0][0], '').trim();
    } else {
      const words: Record<string, string> = { واحد: '1', واحده: '1', اثنين: '2', اثنتين: '2', ثلاث: '3', ثلاثه: '3', اربع: '4', اربعه: '4', خمس: '5', خمسه: '5', ست: '6', سته: '6', سبع: '7', سبعه: '7', ثمان: '8', ثمانيه: '8', تسع: '9', تسعه: '9', عشر: '10', عشره: '10' };
      text = text.replace(/^(\S+)\s+/, (full, word: string) => words[word] ? `${words[word]} ` : full);
      const count = text.match(/^(\d+(?:\.\d+)?)\s*/);
      if (count) { quantity = Number(count[1]); text = text.slice(count[0].length); }
      const measure = text.match(/^(حبه|حبات|عدد|صحن|طبق|كوب|اكواب|كاسه|كاسات|كاس|ملعقه|معالق|ملاعق|سكوب|سكوبات|مكيال|مكاييل|scoop|scoops|cup|cups|glass|glasses)\s+(?:(?:من|of)\s+)?/);
      if (measure) {
        unit = /صحن|طبق/.test(measure[1]) ? 'plate' : /سكوب|سكوبات|مكيال|مكاييل|scoop/.test(measure[1]) ? 'portion' : /كوب|اكواب|كاس|cup|glass/.test(measure[1]) ? 'cup' : /ملعقه|معالق|ملاعق/.test(measure[1]) ? 'spoon' : 'portion';
        text = text.slice(measure[0].length);
      }
    }
    const food = mealReferences.find(food => food.mealAliases.includes(text.replace(/^ال/, '')));
    if (!food || quantity <= 0 || quantity > 10000 || (unit !== 'g' && unit !== 'portion' && !food[unit])) return null;
    parts.push({ id: food.id, quantity, unit });
  }
  return parts;
}

/** Use only complete user-supplied per-scoop macros; scoop weight is an explicit USDA reference assumption. */
export function proteinPowderLabelEstimate(description: string, language: AppLanguage = 'ar') {
  const text = normal(description);
  if (!/(?:سكوب|سكوبات|مكيال|مكاييل|scoop|scoops)/.test(text)
    || !/(?:بروتين|protein|whey|واي)/.test(text)) return null;

  const proteinMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:جرام|غرام|غ|grams?|g)\s*(?:من\s*)?(?:بروتين|protein)/);
  const zeroCarbs = /(?:زيرو|صفر|بدون|0)\s*(?:كارب|كربوهيدرات|carbs?|carbohydrates?)/.test(text);
  const zeroFat = /(?:زيرو|صفر|بدون|0)\s*(?:دهون|دهن|fat)/.test(text);
  if (!proteinMatch || !zeroCarbs || !zeroFat) return null;
  const proteinPerScoop = Number(proteinMatch[1]);
  if (!Number.isFinite(proteinPerScoop) || proteinPerScoop <= 0 || proteinPerScoop > 100) return null;

  const scoopCountMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:سكوب|سكوبات|مكيال|مكاييل|scoops?)/);
  const scoopCount = scoopCountMatch ? Number(scoopCountMatch[1]) : 1;
  if (!Number.isFinite(scoopCount) || scoopCount <= 0 || scoopCount > 10) return null;

  const servingGrams = 32; // USDA FoodData Central FDC 173180 reference measure.
  const caloriesMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:سعره|سعرات|كيلو.?سعره|kcal|calories?)/);
  const caloriesPerScoop = caloriesMatch ? Number(caloriesMatch[1]) : proteinPerScoop * 4;
  if (!Number.isFinite(caloriesPerScoop) || caloriesPerScoop < 0 || caloriesPerScoop > 1200) return null;
  const portionGrams = servingGrams * scoopCount;
  const english = language === 'en';
  return {
    status: 'ready' as const,
    productName: english ? 'Protein powder (user-provided label values)' : 'مسحوق بروتين (قيم الملصق التي أدخلتها)',
    brand: '',
    basis: '100g' as const,
    calories: Math.round(caloriesPerScoop / servingGrams * 100 * 10000) / 10000,
    protein: Math.round(proteinPerScoop / servingGrams * 100 * 10000) / 10000,
    carbs: 0,
    fat: 0,
    fiber: null,
    sugar: null,
    sodium: null,
    potassium: null,
    confidence: 'low' as const,
    sourceType: 'estimate' as const,
    sourceId: 'USDA-FDC-173180',
    sourceUrl: 'https://fdc.nal.usda.gov/food-details/173180/nutrients',
    portionGrams,
    portionDescription: english
      ? `${scoopCount} scoop(s); assumed ${servingGrams} g per scoop`
      : `${scoopCount} مكيال؛ وزن مرجعي تقريبي ${servingGrams} غ لكل مكيال`,
    notes: english
      ? `Protein, zero carbohydrate and zero fat are user-provided values per scoop. Calories are calculated from those macros unless the user supplied calories. Scoop mass is an adjustable 32 g USDA reference assumption (FDC 173180), not this product's verified label.`
      : `البروتين وصفر الكربوهيدرات وصفر الدهون قيم أدخلها المستخدم لكل مكيال. حُسبت السعرات منها ما لم يذكر المستخدم سعرات. وزن المكيال افتراض مرجعي تقريبي قابل للتعديل (32 غ من USDA، FDC 173180)، وليس وزن هذا المنتج المؤكد.`,
    missingDetails: [],
  };
}

export function isUnresolvedJuice(description: string) {
  return /عصير|juice/.test(normal(description)) && parseMealText(description) === null;
}

export function calculateMeal(
  parts: MealPart[],
  visual = false,
  language: AppLanguage = 'ar',
  omittedComponents: string[] = [],
  identifiedFoods: string[] = [],
) {
  if (!parts.length || parts.length > 12) throw new Error('Invalid component count');
  const resolved = parts.map(part => {
    const food = mealReferences.find(food => food.id === part.id);
    if (!food || !['portion', 'g', 'spoon', 'cup', 'plate'].includes(part.unit)
      || !Number.isFinite(part.quantity) || part.quantity <= 0) throw new Error('Invalid meal component');
    const multiplier = part.unit === 'g' ? 1 : part.unit === 'portion' ? food.grams : food[part.unit];
    if (!multiplier) throw new Error('Unsupported serving');
    const grams = multiplier * part.quantity;
    if (grams > 10000) throw new Error('Portion too large');
    return { food, grams };
  });
  const grams = resolved.reduce((sum, part) => sum + part.grams, 0);
  if (grams > 10000) throw new Error('Meal too large');
  const weighted = (key: 'calories' | 'protein' | 'carbs' | 'fat') =>
    Math.round(resolved.reduce((sum, part) => sum + part.food[key] * part.grams, 0) / grams * 10000) / 10000;
  const weightedMicro = (key: 'fiber' | 'sugar' | 'sodium' | 'potassium') => {
    const partsWithValues = resolved.map(part => ({
      grams: part.grams,
      value: referenceMicronutrientsById[part.food.id]?.[key] ?? null,
    }));
    if (partsWithValues.some(part => part.value === null)) return null;
    return Math.round(partsWithValues.reduce((sum, part) => sum + (part.value ?? 0) * part.grams, 0) / grams * 10000) / 10000;
  };
  const label = resolved.map(({ food, grams }) => `${referenceFoodDisplayName(food, language)}: ${Math.round(grams * 10) / 10} ${language === 'en' ? 'g' : 'غ'}`).join(' + ');
  const namedReferenceIds = new Set(identifiedFoods.flatMap(name => {
    const id = referenceForMealFoodName(name)?.id;
    return id ? [id] : [];
  }));
  const componentNames = [...new Set(resolved
    .filter(({ food }) => !identifiedFoods.length
      || !namedReferenceIds.has(food.id)
      || identifiedFoods.some(name =>
        normal(name).replace(/^ال/, '') === normal(referenceFoodDisplayName(food, language)).replace(/^ال/, ''),
      ))
    .map(({ food }) => referenceFoodDisplayName(food, language)))];
  const canonicalizeKnownFoods = (names: string[]) => names.map(name => {
    const key = normal(name).replace(/^ال/, '');
    const match = mealReferences.find(food => food.mealAliases.includes(key));
    return match ? referenceFoodDisplayName(match, language) : name;
  });
  const listedFoods = sanitizeMealFoodNames([
    ...canonicalizeKnownFoods(identifiedFoods),
    ...componentNames,
    ...canonicalizeKnownFoods(omittedComponents),
  ]);
  const productName = (identifiedFoods.length
    ? listedFoods.join(language === 'en' ? ', ' : '، ')
    : componentNames.join(language === 'en' ? ' + ' : ' مع ')).slice(0, 120);
  const ids = new Set(resolved.map(({ food }) => food.id));
  const assumptionsNote = [
    ...(ids.has('168878') ? [language === 'en' ? 'Rice is cooked.' : 'الأرز مطبوخ.'] : []),
    ...(ids.has('171477') || ids.has('171077') ? [language === 'en' ? 'Chicken is skinless.' : 'الدجاج دون جلد.'] : []),
    ...(!ids.has('171413') ? [language === 'en' ? 'Added oil is excluded unless stated.' : 'الزيت المضاف غير محسوب ما لم يُذكر.'] : []),
  ].join(' ');
  const omittedNote = omittedComponents.length
    ? language === 'en'
      ? `Not included in this estimate because no reliable food reference matched: ${omittedComponents.join(', ')}. Add these items separately or provide their ingredients for a more complete result.`
      : `لم تدخل في التقدير لعدم وجود مرجع غذائي مطابق: ${omittedComponents.join('، ')}. أضفها منفصلة أو اذكر مكوناتها لتحسين التقدير.`
    : '';
  return {
    status: 'ready' as const, productName, identifiedFoods: listedFoods,
    brand: '', basis: '100g' as const, calories: weighted('calories'), protein: weighted('protein'),
    carbs: weighted('carbs'), fat: weighted('fat'),
    fiber: weightedMicro('fiber'), sugar: weightedMicro('sugar'),
    sodium: weightedMicro('sodium'), potassium: weightedMicro('potassium'),
    confidence: 'low' as const, sourceType: 'estimate' as const,
    sourceId: resolved.map(({ food }) => `USDA-FDC-${food.id}`).join(','),
    sourceUrl: `https://fdc.nal.usda.gov/food-details/${resolved[0].food.id}/nutrients`,
    portionGrams: Math.round(grams * 10) / 10, portionDescription: label.slice(0, 300),
    notes: language === 'en'
      ? `${visual ? 'Visual estimate of ingredients and portion weight. ' : ''}${omittedNote} ${assumptionsNote} Values use fixed USDA references (${resolved.map(({ food }) => food.id).join(', ')}). ${label}. Serving weights are approximate and adjustable.`.slice(0, 500)
      : `${visual ? 'تقدير بصري للمكونات والوزن؛ ' : ''}${omittedNote} ${assumptionsNote} القيم من مراجع USDA ثابتة (${resolved.map(({ food }) => food.id).join('، ')}). ${label}. أوزان الحصص افتراضات تقريبية قابلة للتعديل.`.slice(0, 500),
    missingDetails: [],
  };
}

export function isCacheableCalculatedMeal(value: unknown): value is ReturnType<typeof calculateMeal> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const result = value as Record<string, unknown>;
  return result.status === 'ready'
    && result.sourceType === 'estimate'
    && typeof result.sourceId === 'string'
    && typeof result.sourceUrl === 'string'
    && typeof result.portionGrams === 'number'
    && typeof result.calories === 'number'
    && typeof result.protein === 'number'
    && typeof result.carbs === 'number'
    && typeof result.fat === 'number'
    && Array.isArray(result.identifiedFoods)
    && Array.isArray(result.missingDetails);
}

// Only normalized text results, no photos/audio or identities; bounded and volatile.
const textCache = new Map<string, ReturnType<typeof calculateMeal>>();
const cacheKey = (description: string, language: AppLanguage) => createHash('sha256').update(`${language}\0${normal(description)}`).digest('hex');
export function cachedMeal(description: string, language: AppLanguage = 'ar') { return textCache.get(cacheKey(description, language)); }
export function rememberMeal(description: string, result: ReturnType<typeof calculateMeal>, language: AppLanguage = 'ar') {
  if (textCache.size >= 512) textCache.delete(textCache.keys().next().value!);
  textCache.set(cacheKey(description, language), result);
}
