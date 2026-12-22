export type NutritionBasis = '100g' | '100ml';

export interface AnalysisLike {
  status: 'ready' | 'needs_details' | 'unreadable';
  productName?: string | null;
  brand?: string | null;
  basis: NutritionBasis;
  calories: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  confidence: 'high' | 'medium' | 'low';
  sourceType: string;
  notes: string;
}

export interface ManualFields {
  name: string;
  brand: string;
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
  basis: NutritionBasis;
}

export function productPhotoAnalysisPayload(photoBase64: string) {
  return {
    details: '',
    imageBase64: photoBase64 || undefined,
    imageMimeType: photoBase64 ? 'image/jpeg' as const : undefined,
  };
}

export function buildProductSearchQueries(productName: string, brand: string): string[] {
  const name = productName.trim().replace(/\s+/g, ' ');
  const maker = brand.trim().replace(/\s+/g, ' ');
  const nameTokens = name.match(/[\p{L}\p{N}]+(?:[-'][\p{L}\p{N}]+)*/gu) ?? [];
  const productCore = nameTokens
    .filter((token) => !/^(?:product|food|plain|original|classic|new|nutrition|protein)$/i.test(token))
    .slice(0, 2)
    .join(' ');
  const firstPair = nameTokens.slice(0, 2).join(' ');
  return [...new Set([
    maker && name ? `${maker} ${name}` : '',
    name,
    maker && firstPair ? `${maker} ${firstPair}` : '',
    firstPair,
    productCore,
    maker,
  ].map((query) => query.trim().replace(/\s+/g, ' ').slice(0, 160)).filter(Boolean))].slice(0, 5);
}

const GENERIC_PRODUCT_TOKENS = new Set([
  'food', 'product', 'nutrition', 'protein', 'milk', 'drink', 'shake', 'powder',
  'plain', 'original', 'classic', 'vanilla', 'chocolate', 'low', 'fat',
  'منتج', 'غذاء', 'تغذيه', 'تغذية', 'بروتين', 'حليب', 'مشروب', 'مسحوق',
  'ساده', 'اصلي', 'كلاسيك', 'فانيلا', 'شوكولاته', 'قليل', 'الدسم',
]);

function normalizeSearchToken(token: string): string {
  const normalized = token
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[أإآٱ]/gu, 'ا')
    .replace(/ى/gu, 'ي')
    .replace(/ة/gu, 'ه')
    .replace(/\u0640/gu, '')
    .toLocaleLowerCase();
  if (normalized === 'loaves') return 'loaf';
  if (normalized.length > 4 && normalized.endsWith('ies')) return `${normalized.slice(0, -3)}y`;
  return normalized.length > 4 && normalized.endsWith('s') ? normalized.slice(0, -1) : normalized;
}

function searchTokens(value: string): Set<string> {
  return new Set((value.match(/[\p{L}\p{N}]+/gu) ?? [])
    .map(normalizeSearchToken)
    .filter(Boolean));
}

export function rankProductMatches<T extends { id: string; barcode?: string; name: string; brand: string }>(
  products: T[],
  productName: string,
  brand: string,
): T[] {
  const expectedName = searchTokens(productName);
  const expectedBrand = searchTokens(brand);
  const distinctNameTokens = new Set([...expectedName].filter((token) => !GENERIC_PRODUCT_TOKENS.has(token)));
  const identityNameTokens = distinctNameTokens.size > 0 ? distinctNameTokens : expectedName;
  const minimumNameMatches = Math.min(2, identityNameTokens.size);
  const score = (product: T) => {
    const nameTokens = searchTokens(`${product.name} ${product.brand}`);
    const brandTokens = searchTokens(product.brand);
    const nameOverlap = [...identityNameTokens].filter((token) => nameTokens.has(token)).length;
    const brandOverlap = [...expectedBrand].filter((token) => nameTokens.has(token)).length;
    const relevant = nameOverlap >= minimumNameMatches && (expectedBrand.size === 0 || brandOverlap > 0);
    return relevant ? nameOverlap * 4 + brandOverlap * 3 + [...expectedBrand].filter((token) => brandTokens.has(token)).length : -1;
  };
  const seen = new Set<string>();
  return products
    .filter((product) => {
      const key = product.barcode || product.id;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .filter((product) => score(product) >= 0)
    .sort((a, b) => score(b) - score(a));
}

export type ConfidentProductMatch<T> = {
  food: T;
  needsPackageReview: boolean;
};

type MatchableFood = {
  barcode?: string;
  name: string;
  brand: string;
  packageQuantity?: string;
  nutritionBasis?: NutritionBasis | 'serving';
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number | null;
  sugar?: number | null;
  sodium?: number | null;
  potassium?: number | null;
};

function matchWords(value: string, omitPackageSize = false) {
  let text = value
    .replace(/[٠-٩۰-۹]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹'.indexOf(digit) % 10))
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');
  if (omitPackageSize) {
    text = text.replace(/\d+(?:[.,]\d+)?\s*(?:fl\s*oz|fluid\s*ounces?|كيلوجرام|كيلوغرام|كيلو|كغ|kg|kgs?|lbs?|pounds?|ounces?|oz|grams?|gram|gr|g|جم|جرام|غرام|غ|lit(?:er|re)s?|l|ml|cl|ملل|مل|مليلتر|لتر)(?!\s*(?:protein|بروتين|carb|كارب|carbohydrate|sugar|سكر|fat|دهون|fiber|fibre|الياف|صوديوم|sodium|calories?|سعرات))/gi, ' ');
  }
  return text.toLocaleLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .sort();
}

function packageSizeForMatch(value: string | undefined, productName: string) {
  const explicit = value?.trim();
  const digits = '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹';
  const normalized = (explicit || productName)
    .replace(/[٠-٩۰-۹]/g, (digit) => String(digits.indexOf(digit) % 10))
    .replace(/[٫،]/g, '.');
  const match = normalized.match(
    /(\d+(?:[.,٫]\d+)?)\s*(fl\s*oz|fluid\s*ounces?|كيلوجرام|كيلوغرام|كيلو|كغ|kg|kgs?|lbs?|pounds?|ounces?|oz|grams?|gram|gr|g|جم|جرام|غرام|غ|lit(?:er|re)s?|l|ml|cl|ملل|مل|مليلتر|لتر)(?!\s*(?:protein|بروتين|carb|كارب|carbohydrate|sugar|سكر|fat|دهون|fiber|fibre|الياف|صوديوم|sodium|calories?|سعرات))/i,
  );
  if (!match) return null;
  const amount = Number(match[1].replace(/[٫,]/g, '.'));
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const unit = match[2].toLocaleLowerCase();
  if (/^(?:كيلوجرام|كيلوغرام|كيلو|كغ)$/.test(unit)) return { amount: amount * 1000, unit: 'g' };
  if (/^(?:جم|جرام|غرام|غ|gram|grams?)$/.test(unit)) return { amount, unit: 'g' };
  if (/^(?:ملل|مل|مليلتر)$/.test(unit)) return { amount, unit: 'ml' };
  if (/^(?:l|liter|litre|liters|litres|لتر)$/.test(unit)) return { amount: amount * 1000, unit: 'ml' };
  if (unit === 'cl') return { amount: amount * 10, unit: 'ml' };
  if (/^(?:ml)$/.test(unit)) return { amount, unit: 'ml' };
  if (/^(?:fl\s*oz|fluid\s*ounces?)$/.test(unit)) return { amount: amount * 29.5735295625, unit: 'ml' };
  if (/^(?:lb|lbs|pound|pounds)$/.test(unit)) return { amount: amount * 453.59237, unit: 'g' };
  if (/^(?:oz|ounce|ounces)$/.test(unit)) return { amount: amount * 28.349523125, unit: 'g' };
  const parsed = { amount: amount * (/^(?:kg|kgs?)$/.test(unit) ? 1000 : 1), unit: 'g' as const };
  return parsed.amount <= 10_000 ? parsed : null;
}

function productValuesConflict<T extends MatchableFood>(foods: T[]) {
  const keys = ['calories', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'sodium', 'potassium'] as const;
  return foods.some((food, index) => index > 0 && (
    (food.nutritionBasis ?? '100g') !== (foods[0]?.nutritionBasis ?? '100g')
    || foods.slice(0, index).some((other) => keys.some((key) => {
      const current = food[key];
      const previous = other[key];
      return typeof current === 'number' && typeof previous === 'number' && Math.abs(current - previous) > 0.01;
    }))
  ));
}

function preferredFood<T extends MatchableFood>(foods: T[]) {
  const rank: Record<string, number> = { high: 0, medium: 1, low: 2 };
  return [...foods].sort((first, second) =>
    (rank[(first as T & { nutritionConfidence?: string }).nutritionConfidence ?? 'medium'] ?? 3)
    - (rank[(second as T & { nutritionConfidence?: string }).nutritionConfidence ?? 'medium'] ?? 3),
  )[0] ?? null;
}

/** Barcode first; otherwise require name + brand, and guard unknown package sizes against conflicts. */
export function confidentProductMatch<T extends MatchableFood>(
  foods: T[],
  identity: { name: string; brand: string; barcode?: string; packageSize?: string },
): ConfidentProductMatch<T> | null {
  const barcode = identity.barcode?.replace(/\D/g, '') ?? '';
  if (barcode) {
    const barcodeMatches = foods.filter((food) => food.barcode?.replace(/\D/g, '') === barcode);
    if (barcodeMatches.length) {
      const requestedSize = packageSizeForMatch(identity.packageSize, identity.name);
      const compatible = barcodeMatches.filter((food) => {
        const storedSize = packageSizeForMatch(food.packageQuantity, food.name);
        return !(requestedSize && storedSize
          && (requestedSize.unit !== storedSize.unit || Math.abs(requestedSize.amount - storedSize.amount) > 0.01));
      });
      if (!compatible.length) return null;
      const exactSize = requestedSize ? compatible.filter((food) => {
        const storedSize = packageSizeForMatch(food.packageQuantity, food.name);
        return storedSize && requestedSize.unit === storedSize.unit
          && Math.abs(requestedSize.amount - storedSize.amount) <= 0.01;
      }) : [];
      const candidatesToUse = exactSize.length ? exactSize : compatible;
      if (productValuesConflict(candidatesToUse)) return null;
      const food = preferredFood(candidatesToUse);
      return food ? { food, needsPackageReview: exactSize.length === 0 } : null;
    }
  }

  const wantedName = matchWords(identity.name, true);
  const wantedBrand = matchWords(identity.brand);
  if (!wantedName.length || !wantedBrand.length) return null;
  const named = foods.filter((food) => {
    const foodName = matchWords(food.name, true);
    const foodBrand = matchWords(food.brand);
    return wantedName.length === foodName.length
      && wantedName.every((word, index) => word === foodName[index])
      && wantedBrand.every((word) => foodBrand.includes(word));
  });
  if (!named.length) return null;

  const requestedSize = packageSizeForMatch(identity.packageSize, identity.name);
  const compatible = named.filter((food) => {
    const storedSize = packageSizeForMatch(food.packageQuantity, food.name);
    return !(requestedSize && storedSize
      && (requestedSize.unit !== storedSize.unit || Math.abs(requestedSize.amount - storedSize.amount) > 0.01));
  });
  if (!compatible.length) return null;

  const exactSize = requestedSize ? compatible.filter((food) => {
    const storedSize = packageSizeForMatch(food.packageQuantity, food.name);
    return storedSize && requestedSize.unit === storedSize.unit
      && Math.abs(requestedSize.amount - storedSize.amount) <= 0.01;
  }) : [];
  if (exactSize.length) {
    if (productValuesConflict(exactSize)) return null;
    const food = preferredFood(exactSize);
    return food ? { food, needsPackageReview: false } : null;
  }

  const unknownSize = compatible.filter((food) =>
    !requestedSize || !packageSizeForMatch(food.packageQuantity, food.name),
  );
  if (!unknownSize.length || productValuesConflict(unknownSize)) return null;
  const food = preferredFood(unknownSize);
  return food ? { food, needsPackageReview: true } : null;
}

const numberField = (value: number | null | undefined, usable: boolean) =>
  usable && typeof value === 'number' && Number.isFinite(value) && value >= 0 ? String(value) : '';

/**
 * Builds the form state after an analysis. Every macro field is replaced:
 * unknown (null) values become empty so a previous product's numbers never survive.
 * Name and brand keep the user's text only when the analysis did not read one.
 */
export function fieldsFromAnalysis(result: AnalysisLike, current: ManualFields): ManualFields {
  const usable = result.status !== 'unreadable';
  return {
    name: usable && result.productName?.trim() ? result.productName.trim() : current.name,
    brand: usable && result.brand?.trim() ? result.brand.trim() : current.brand,
    calories: numberField(result.calories, usable),
    protein: numberField(result.protein, usable),
    carbs: numberField(result.carbs, usable),
    fat: numberField(result.fat, usable),
    basis: usable ? result.basis : current.basis,
  };
}

export interface NutritionMeta {
  nutritionConfidence?: 'high' | 'medium' | 'low';
  nutritionIsApproximate?: boolean;
  nutritionConfidenceReason?: string;
}

/**
 * Confidence metadata for a manual save. AI confidence is attached only when the
 * user saved the AI values untouched; any manual edit of numbers or basis drops it.
 */
export function nutritionMetaForSave(analysis: AnalysisLike | null, editedAfterAnalysis: boolean): NutritionMeta {
  if (!analysis || editedAfterAnalysis || analysis.status === 'unreadable' || analysis.sourceType === 'unknown') {
    return {};
  }
  return {
    nutritionConfidence: analysis.status === 'ready' ? analysis.confidence : 'low',
    nutritionIsApproximate: analysis.sourceType === 'estimate' ? true : undefined,
    nutritionConfidenceReason: `${analysis.sourceType === 'catalog'
      ? 'مرجع غذائي'
      : analysis.sourceType === 'web'
        ? 'بحث ويب موثق'
        : 'مساعدة الذكاء الاصطناعي'}: ${analysis.notes}`,
  };
}

/** Monotonic token used to drop results of superseded async analyses. */
export function createRequestGate() {
  let current = 0;
  return {
    next: () => ++current,
    invalidate: () => { current += 1; },
    isCurrent: (token: number) => token === current,
  };
}
