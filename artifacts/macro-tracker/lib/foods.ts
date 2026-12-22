import { displayTranslation } from './translation-runtime';
import { matchesLocalFoodSearch } from './food-search-normalization';
import { saudiDishFoods } from './saudi-dishes';
import { officialSaudiFoods } from './official-saudi-foods';
import { saudiMarketFoodByBarcode, saudiMarketProducts } from './saudi-market-products';
import { saudiRestaurantFoods } from './saudi-restaurants';

export type FoodCatalog = 'saudi' | 'global';
export type FoodServingOption = { label: string; grams: number };
export type FoodNutritionBasis = '100g' | '100ml' | 'serving';

export type FoodProduct = {
  id: string;
  name: string;
  brand: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  /** Per-100 g/ml values from the selected source; omitted when unavailable. */
  fiber?: number;
  /** Total sugars, not added sugars, per 100 g/ml. */
  sugar?: number;
  /** Saturated fat per 100 g/ml from the product source. */
  saturatedFat?: number;
  /** Milligrams per 100 g/ml. */
  sodium?: number;
  /** Milligrams per 100 g/ml. */
  potassium?: number;
  iron?: number;
  calcium?: number;
  /** Micrograms per 100 g/ml. */
  vitaminB12?: number;
  vitaminD?: number;
  barcode?: string;
  barcodeAliases?: string[];
  searchAliases?: string[];
  image?: string;
  serving?: string;
  /** Unit used when nutritionBasis is "serving", e.g. piece, cup, or meal. */
  servingUnit?: string;
  servingOptions?: FoodServingOption[];
  packageQuantity?: string;
  catalog?: FoodCatalog;
  marketCountry?: 'Saudi Arabia';
  marketCountries?: string[];
  originCountries?: string[];
  nutritionIsApproximate?: boolean;
  nutritionConfidence?: 'high' | 'medium' | 'low';
  nutritionConfidenceReason?: string;
  nutritionBasis?: FoodNutritionBasis;
  nutritionComplete?: true;
  source: 'Open Food Facts' | 'USDA FoodData Central' | 'manual';
  sourceId?: string;
  sourceUrl?: string;
  recipe?: import('./recipes').RecipeDefinition;
};

export type IncompleteFoodProduct = {
  id: string;
  name: string;
  brand: string;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  barcode?: string;
  barcodeAliases?: string[];
  searchAliases?: string[];
  image?: string;
  packageQuantity?: string;
  source: 'Open Food Facts' | 'manual';
  catalog?: FoodCatalog;
  marketCountry?: 'Saudi Arabia';
  marketCountries?: string[];
  originCountries?: string[];
  sourceId?: string;
  sourceUrl?: string;
  nutritionBasis?: FoodNutritionBasis;
  serving?: string;
  servingUnit?: string;
  nutritionComplete: false;
  nutritionConfidence: 'low';
  nutritionConfidenceReason: string;
  nutritionIsApproximate?: boolean;
  missingNutrition: string[];
};
export type FoodSearchProduct = FoodProduct | IncompleteFoodProduct;

export function foodAmountUnit(food: { nutritionBasis?: FoodNutritionBasis; servingUnit?: string }): string {
  if (food.nutritionBasis === 'serving') return displayTranslation(food.servingUnit || 'حصة');
  return displayTranslation(food.nutritionBasis === '100ml' ? 'مل' : 'غ');
}

export function foodAmountScale(food: { nutritionBasis?: FoodNutritionBasis }, amount: number): number {
  return food.nutritionBasis === 'serving' ? amount : amount / 100;
}

export function defaultFoodAmount(
  food: { nutritionBasis?: FoodNutritionBasis } | IncompleteFoodProduct,
): number {
  return 'nutritionBasis' in food && food.nutritionBasis === 'serving' ? 1 : 100;
}

type Nutriments = Record<string, number | string | undefined>;
type ApiProduct = {
  code?: string;
  product_name?: string;
  product_name_ar?: string;
  brands?: string | string[] | null;
  nutriments?: Nutriments;
  image_front_url?: string;
  quantity?: string;
  serving_size?: string;
  countries_tags?: string[] | string | null;
  countries_tags_en?: string[] | string | null;
  origins_tags?: string[] | string | null;
  origins_tags_en?: string[] | string | null;
  data_quality_errors_tags?: string[];
  data_quality_warnings_tags?: string[];
  data_quality_bugs_tags?: string[];
  data_sources_tags?: string[];
  nutrition_data_per?: string;
};

const FIELDS =
  'code,product_name,product_name_ar,brands,nutriments,image_front_url,quantity,serving_size,countries_tags,countries_tags_en,origins_tags,origins_tags_en,data_quality_errors_tags,data_quality_warnings_tags,data_quality_bugs_tags,data_sources_tags,nutrition_data_per';
const SAUDI_API = 'https://sa-en.openfoodfacts.org';
const PRODUCT_API = 'https://world.openfoodfacts.org';
const GLOBAL_SEARCH_API = 'https://search.openfoodfacts.org';
const PAGE_SIZE = 40;
export const OPEN_FOOD_FACTS_TIMEOUT_MS = 12_000;
const SEARCH_CACHE_TTL_MS = 10 * 60 * 1000;
const searchCache = new Map<string, { expiresAt: number; result: FoodSearchPage }>();

const OFFICIAL_RESTAURANT_BRANDS = new Set(['Pizza Hut السعودية', "McDonald's السعودية", 'Five Guys']);
const officialRestaurantFoods = officialSaudiFoods.filter((food) => OFFICIAL_RESTAURANT_BRANDS.has(food.brand));

export const allRestaurantFoods: FoodSearchProduct[] = [
  ...saudiRestaurantFoods,
  ...officialRestaurantFoods,
];

export const RESTAURANT_BRANDS = [
  ...new Set(allRestaurantFoods.map((food) => food.brand)),
];

export function searchRestaurantFoods(term: string, brand = 'الكل'): FoodSearchProduct[] {
  return allRestaurantFoods.filter((food) =>
    (brand === 'الكل' || food.brand === brand)
    && (!term.trim() || matchesLocalFoodSearch(term, food)),
  );
}

export function searchLocalSaudiDishes(term: string): FoodSearchProduct[] {
  return [
    ...saudiDishFoods,
    ...officialSaudiFoods.filter((food) => !OFFICIAL_RESTAURANT_BRANDS.has(food.brand)),
    ...saudiMarketProducts,
  ]
    .filter((food) => matchesLocalFoodSearch(term, food));
}

export type FoodSearchPage = {
  foods: FoodSearchProduct[];
  total: number;
  page: number;
  pageCount: number;
  catalog: FoodCatalog;
  countIsExact: boolean;
};

function nutrientValue(value: number | string | undefined): number | null {
  if (value === undefined || value === '') return null;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function normalizedNutrientPer100(nutrients: Nutriments, nutrient: string, target: 'mg' | 'mcg'): number | null {
  const value = nutrientValue(nutrients[`${nutrient}_100g`]);
  const unit = nutrients[`${nutrient}_unit`];
  if (value === null || typeof unit !== 'string') return null;
  const normalizedUnit = unit.trim().toLowerCase();
  const microgramUnits = ['µg', 'μg', 'mcg'];
  if (target === 'mg') {
    if (normalizedUnit === 'mg') return value;
    if (normalizedUnit === 'g') return value * 1000;
    if (microgramUnits.includes(normalizedUnit)) return value / 1000;
    return null;
  }
  switch (normalizedUnit) {
    case 'mcg':
    case 'µg':
    case 'μg': return value;
    case 'mg': return value * 1000;
    case 'g': return value * 1_000_000;
    default: return null;
  }
}

function normalizeTags(value?: string[] | string | null): string[] {
  const tags = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [];
  return [...new Set(tags
    .map((tag) => tag.trim().replace(/^[a-z]{2,3}:/i, '').replace(/-/g, ' '))
    .filter(Boolean))];
}

function firstBrand(value?: string | string[] | null): string {
  const brand = Array.isArray(value) ? value[0] : value?.split(',')[0];
  return brand?.trim() || '';
}

function fallbackProductId(product: ApiProduct, name: string): string {
  const identity = [
    product.product_name_ar,
    product.product_name,
    name,
    firstBrand(product.brands),
    product.quantity,
    product.serving_size,
    product.nutrition_data_per,
    product.nutriments?.['energy-kcal_100g'],
    product.nutriments?.['proteins_100g'],
    product.nutriments?.['carbohydrates_100g'],
    product.nutriments?.['fat_100g'],
  ].map((value) => String(value ?? '').normalize('NFKC').trim().toLocaleLowerCase()).join('\u001f');
  let first = 0x811c9dc5;
  let second = 0x9e3779b9;
  for (let index = 0; index < identity.length; index++) {
    const code = identity.charCodeAt(index);
    first = Math.imul(first ^ code, 0x01000193);
    second = Math.imul(second ^ code, 0x85ebca6b);
    second ^= second >>> 13;
  }
  return `off-${(first >>> 0).toString(36)}${(second >>> 0).toString(36)}`;
}

function productLocations(product: ApiProduct) {
  const marketCountries = normalizeTags(product.countries_tags_en?.length ? product.countries_tags_en : product.countries_tags);
  const originCountries = normalizeTags(product.origins_tags_en?.length ? product.origins_tags_en : product.origins_tags);
  const inSaudiArabia = marketCountries.some((country) => country.toLowerCase() === 'saudi arabia');
  return {
    marketCountries: marketCountries.length > 0 ? marketCountries : undefined,
    originCountries: originCountries.length > 0 ? originCountries : undefined,
    marketCountry: inSaudiArabia ? 'Saudi Arabia' as const : undefined,
  };
}

function toFood(product: ApiProduct, catalog: FoodCatalog): FoodProduct | null {
  const name = product.product_name_ar?.trim() || product.product_name?.trim();
  if (!name) return null;

  const nutrients = product.nutriments ?? {};
  const kcal = nutrientValue(nutrients['energy-kcal_100g']);
  const energyKj = nutrientValue(nutrients['energy_100g']);
  const protein = nutrientValue(nutrients['proteins_100g']);
  const carbs = nutrientValue(nutrients['carbohydrates_100g']);
  const fat = nutrientValue(nutrients['fat_100g']);
  const fiber = nutrientValue(nutrients['fiber_100g']);
  const sugar = nutrientValue(nutrients['sugars_100g']);
  const saturatedFat = nutrientValue(nutrients['saturated-fat_100g']);
  // Normalize only when Open Food Facts provides the nutrient's unit. Unknown
  // units remain unavailable instead of being guessed or mislabeled.
  const sodium = normalizedNutrientPer100(nutrients, 'sodium', 'mg');
  const potassium = normalizedNutrientPer100(nutrients, 'potassium', 'mg');
  const iron = normalizedNutrientPer100(nutrients, 'iron', 'mg');
  const calcium = normalizedNutrientPer100(nutrients, 'calcium', 'mg');
  const vitaminB12 = normalizedNutrientPer100(nutrients, 'vitamin-b12', 'mcg');
  const vitaminD = normalizedNutrientPer100(nutrients, 'vitamin-d', 'mcg');
  const calories = kcal ?? (energyKj === null ? null : Math.round(energyKj / 4.184));

  // Missing nutrients are unknown, not zero. Do not turn incomplete product
  // records into apparently precise diary values.
  if (calories === null || protein === null || carbs === null || fat === null) return null;

  const isApproximate = ['energy-kcal', 'energy', 'proteins', 'carbohydrates', 'fat'].some((key) =>
    ['_modifier', '_100g_modifier'].some((suffix) => {
      const modifier = nutrients[`${key}${suffix}`];
      return typeof modifier === 'string' && /[~<>]/.test(modifier);
    }),
  );
  const nutritionErrors = (product.data_quality_errors_tags ?? [])
    .filter((tag) => /nutrition|nutriment|energy|calorie|protein|carbohydrate|fat/i.test(tag));
  const nutritionWarnings = (product.data_quality_warnings_tags ?? [])
    .filter((tag) => /nutrition|nutriment|energy|calorie|protein|carbohydrate|fat/i.test(tag));
  const producerSource = (product.data_sources_tags ?? []).some(
    (tag) => tag.toLowerCase() === 'producers' || tag.toLowerCase().startsWith('producer-'),
  );
  const macrosOutOfRange =
    protein > 100 ||
    carbs > 100 ||
    fat > 100 ||
    protein + carbs + fat > 105 ||
    calories > 1100;
  const caloriesFromMacros = protein * 4 + carbs * 4 + fat * 9;
  const energyTolerance = Math.max(60, caloriesFromMacros * 0.3 + (fiber ?? 0) * 2);
  const macroEnergyMismatch = Math.abs(calories - caloriesFromMacros) > energyTolerance;
  const nutritionBasis = product.nutrition_data_per?.toLowerCase().includes('ml') ? '100ml' : '100g';
  const nutritionConfidence: NonNullable<FoodProduct['nutritionConfidence']> =
    nutritionErrors.length > 0 || macrosOutOfRange || macroEnergyMismatch
      ? 'low'
      : isApproximate || nutritionWarnings.length > 0 || nutritionBasis === '100ml' || !producerSource
        ? 'medium'
        : 'high';
  const nutritionConfidenceReason =
    nutritionConfidence === 'low'
      ? nutritionErrors.length > 0
        ? 'قاعدة المصدر تسجل مشكلة في بيانات التغذية.'
        : macrosOutOfRange
          ? 'بعض قيم الماكروز تبدو غير منطقية؛ راجع الملصق.'
          : 'السعرات لا تتوافق تقريبًا مع الماكروز؛ راجع ملصق المنتج.'
      : nutritionConfidence === 'medium'
        ? nutritionBasis === '100ml'
          ? 'القيم لكل 100 مل؛ قد يختلف تحويلها إلى وزن بالجرام.'
          : isApproximate
            ? 'بعض القيم تقريبية حسب بيانات المصدر.'
            : nutritionWarnings.length > 0
              ? 'قاعدة المصدر تسجل تنبيهًا متعلقًا بالتغذية.'
              : 'المصدر مجتمعي؛ راجع الأرقام على ملصق المنتج.'
        : 'مصدر الشركة ظاهر في سجل المنتج ولا توجد تنبيهات تغذوية.';
  return {
    id: product.code?.trim() || fallbackProductId(product, name),
    name,
    brand: firstBrand(product.brands),
    calories: Math.round(calories),
    protein,
    carbs,
    fat,
    ...(fiber === null ? {} : { fiber }),
    ...(sugar === null ? {} : { sugar }),
    ...(saturatedFat === null ? {} : { saturatedFat }),
    ...(sodium === null ? {} : { sodium }),
    ...(potassium === null ? {} : { potassium }),
    ...(iron === null ? {} : { iron }),
    ...(calcium === null ? {} : { calcium }),
    ...(vitaminB12 === null ? {} : { vitaminB12 }),
    ...(vitaminD === null ? {} : { vitaminD }),
    barcode: product.code,
    image: product.image_front_url,
    serving: product.serving_size?.trim() || product.quantity?.trim() || undefined,
    packageQuantity: product.quantity?.trim() || undefined,
    catalog,
    ...productLocations(product),
    nutritionIsApproximate: isApproximate,
    nutritionConfidence,
    nutritionConfidenceReason,
    nutritionBasis,
    nutritionComplete: true,
    source: 'Open Food Facts',
  };
}

function toSearchProduct(product: ApiProduct, catalog: FoodCatalog): FoodSearchProduct | null {
  const food = toFood(product, catalog);
  if (food) return food;

  const name = product.product_name_ar?.trim() || product.product_name?.trim();
  if (!name) return null;

  const nutrients = product.nutriments ?? {};
  const hasCalories =
    nutrientValue(nutrients['energy-kcal_100g']) !== null ||
    nutrientValue(nutrients['energy_100g']) !== null;
  const missingNutrition = [
    !hasCalories ? 'السعرات' : '',
    nutrientValue(nutrients['proteins_100g']) === null ? 'البروتين' : '',
    nutrientValue(nutrients['carbohydrates_100g']) === null ? 'الكربوهيدرات' : '',
    nutrientValue(nutrients['fat_100g']) === null ? 'الدهون' : '',
  ].filter(Boolean);
  return {
    id: product.code?.trim() || fallbackProductId(product, name),
    name,
    brand: firstBrand(product.brands),
    barcode: product.code,
    image: product.image_front_url,
    packageQuantity: product.quantity?.trim() || undefined,
    source: 'Open Food Facts',
    catalog,
    ...productLocations(product),
    nutritionComplete: false,
    nutritionConfidence: 'low',
    nutritionConfidenceReason: `تنقصه بيانات ${missingNutrition.join('، ')}؛ أدخلها من ملصق المنتج قبل إضافته.`,
    missingNutrition,
  };
}

function makeAbortError(): Error {
  const error = new Error('Search request was cancelled.');
  error.name = 'AbortError';
  return error;
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw makeAbortError();
}

function waitForRetry(signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    throwIfAborted(signal);
    const timeout = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, 800);
    const onAbort = () => {
      clearTimeout(timeout);
      signal?.removeEventListener('abort', onAbort);
      reject(makeAbortError());
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export async function fetchJson(
  url: string,
  timeoutMs = OPEN_FOOD_FACTS_TIMEOUT_MS,
  externalSignal?: AbortSignal,
): Promise<unknown> {
  throwIfAborted(externalSignal);
  const controller = new AbortController();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const forwardAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', forwardAbort, { once: true });
  try {
    let response: Response;
    try {
      response = await fetch(url, {
        headers: { 'User-Agent': 'MacroTracker/1.0' },
        signal: controller.signal,
      });
    } catch {
      if (externalSignal?.aborted) throw makeAbortError();
      if (controller.signal.aborted) {
        throw new Error(displayTranslation('انتهت مهلة البحث عن المنتج. تحقق من الاتصال وحاول مجددًا.'));
      }
      throw new Error(displayTranslation('تعذر الاتصال بقاعدة المنتجات.'));
    }
    if (!response.ok) {
      if (response.status === 429 || response.status === 503) {
        throw new Error(displayTranslation('قاعدة المنتجات مشغولة مؤقتًا. حاول مرة أخرى بعد قليل.'));
      }
      throw new Error(displayTranslation('تعذر الاتصال بقاعدة المنتجات.'));
    }
    try {
      return await response.json();
    } catch {
      if (externalSignal?.aborted) throw makeAbortError();
      if (controller.signal.aborted) {
        throw new Error(displayTranslation('انتهت مهلة البحث عن المنتج. تحقق من الاتصال وحاول مجددًا.'));
      }
      throw new Error(displayTranslation('تعذر قراءة بيانات المنتجات. حاول مرة أخرى.'));
    }
  } finally {
    clearTimeout(timeout);
    externalSignal?.removeEventListener('abort', forwardAbort);
  }
}

async function withSearchCache(
  key: string,
  fetcher: () => Promise<FoodSearchPage>,
): Promise<FoodSearchPage> {
  const now = Date.now();
  const cached = searchCache.get(key);
  if (cached && cached.expiresAt > now) return cached.result;

  const result = await fetcher();
  searchCache.set(key, { expiresAt: now + SEARCH_CACHE_TTL_MS, result });
  for (const [cacheKey, entry] of searchCache) {
    if (entry.expiresAt <= now) searchCache.delete(cacheKey);
  }
  while (searchCache.size > 100) {
    const oldestKey = searchCache.keys().next().value;
    if (oldestKey === undefined) break;
    searchCache.delete(oldestKey);
  }
  return result;
}

async function searchAt(
  term: string,
  page: number,
  baseUrl = SAUDI_API,
  signal?: AbortSignal,
): Promise<FoodSearchPage> {
  throwIfAborted(signal);
  const cacheKey = `saudi:${term.trim().toLocaleLowerCase()}:${page}`;
  return withSearchCache(cacheKey, async () => {
    const query = new URLSearchParams({
      search_terms: term,
      search_simple: '1',
      action: 'process',
      json: '1',
      page: String(page),
      page_size: String(PAGE_SIZE),
      fields: FIELDS,
    });
    const data = (await fetchJson(
      `${baseUrl}/cgi/search.pl?${query.toString()}`,
      OPEN_FOOD_FACTS_TIMEOUT_MS,
      signal,
    )) as { products?: ApiProduct[]; count?: number; page?: number; page_size?: number };
    const total = Number(data.count ?? data.products?.length ?? 0);
    const pageSize = Number(data.page_size ?? PAGE_SIZE);

    return {
      foods: (data.products ?? []).map((product) => toSearchProduct(product, 'saudi')).filter((food): food is FoodSearchProduct => !!food),
      total,
      page: Number(data.page ?? page),
      pageCount: pageSize > 0 ? Math.ceil(total / pageSize) : 0,
      catalog: 'saudi',
      countIsExact: true,
    };
  });
}

async function searchGlobal(term: string, page: number, signal?: AbortSignal): Promise<FoodSearchPage> {
  throwIfAborted(signal);
  const cacheKey = `global:${term.trim().toLocaleLowerCase()}:${page}`;
  return withSearchCache(cacheKey, async () => {
    const query = new URLSearchParams({
      q: term,
      langs: 'ar,en',
      page: String(page),
      page_size: String(PAGE_SIZE),
      fields: FIELDS,
    });
    const data = (await fetchJson(
      `${GLOBAL_SEARCH_API}/search?${query.toString()}`,
      OPEN_FOOD_FACTS_TIMEOUT_MS,
      signal,
    )) as {
      hits?: ApiProduct[];
      count?: number;
      page?: number;
      page_size?: number;
      is_count_exact?: boolean;
    };
    const total = Number(data.count ?? data.hits?.length ?? 0);
    const pageSize = Number(data.page_size ?? PAGE_SIZE);

    return {
      foods: (data.hits ?? []).map((product) => toSearchProduct(product, 'global')).filter((food): food is FoodSearchProduct => !!food),
      total,
      page: Number(data.page ?? page),
      pageCount: pageSize > 0 ? Math.ceil(total / pageSize) : 0,
      catalog: 'global',
      countIsExact: data.is_count_exact !== false,
    };
  });
}

export async function searchFoods(
  term: string,
  page = 1,
  catalog?: FoodCatalog,
  signal?: AbortSignal,
): Promise<FoodSearchPage> {
  throwIfAborted(signal);
  const localFoods = page === 1 && catalog !== 'global' ? searchLocalSaudiDishes(term) : [];
  const localPage = (): FoodSearchPage => ({
    foods: localFoods,
    total: localFoods.length,
    page: 1,
    pageCount: localFoods.length ? 1 : 0,
    catalog: 'saudi',
    countIsExact: true,
  });
  const mergeLocalFoods = (remote: FoodSearchPage): FoodSearchPage => {
    if (localFoods.length === 0) return remote;
    const remoteIds = new Set(remote.foods.map((food) => food.id));
    const localIds = new Set<string>();
    const localBarcodes = new Set(localFoods.flatMap((food) => [
      food.barcode,
      ...('barcodeAliases' in food ? food.barcodeAliases ?? [] : []),
    ]).filter((barcode): barcode is string => Boolean(barcode)));
    const uniqueLocal = localFoods.filter((food) => {
      if (remoteIds.has(food.id) || localIds.has(food.id)) return false;
      localIds.add(food.id);
      return true;
    });
    const uniqueRemote = remote.foods.filter((food) =>
      !localBarcodes.has(food.barcode ?? '') && !localIds.has(food.id),
    );
    const total = uniqueRemote.length + uniqueLocal.length;
    return {
      ...remote,
      foods: [...uniqueLocal, ...uniqueRemote],
      total,
      pageCount: Math.max(remote.pageCount, Math.ceil(total / PAGE_SIZE)),
    };
  };

  if (catalog === 'global') return searchGlobal(term, page, signal);
  if (catalog === 'saudi') {
    try {
      return mergeLocalFoods(await searchAt(term, page, SAUDI_API, signal));
    } catch (error) {
      if (signal?.aborted || (error instanceof Error && error.name === 'AbortError')) throw makeAbortError();
      if (localFoods.length) return localPage();
      await waitForRetry(signal);
      try {
        return mergeLocalFoods(await searchAt(term, page, SAUDI_API, signal));
      } catch (retryError) {
        if (signal?.aborted || (retryError instanceof Error && retryError.name === 'AbortError')) throw makeAbortError();
        throw error;
      }
    }
  }
  try {
    const localResults = await searchAt(term, page, SAUDI_API, signal);
    if (localResults.foods.length > 0 || localFoods.length > 0) return mergeLocalFoods(localResults);
  } catch (error) {
    if (signal?.aborted || (error instanceof Error && error.name === 'AbortError')) throw makeAbortError();
    if (localFoods.length) return localPage();
    // The Saudi regional endpoint may be temporarily unavailable. Preserve
    // search by falling back to the same Open Food Facts catalog globally.
  }
  return searchGlobal(term, page, signal);
}

export async function getFoodByBarcode(barcode: string, signal?: AbortSignal): Promise<FoodSearchProduct | null> {
  throwIfAborted(signal);
  const localMarketMatch = saudiMarketFoodByBarcode.get(barcode);
  if (localMarketMatch) return { ...localMarketMatch, barcode };

  const officialMatch = officialSaudiFoods.find((food) => food.barcode === barcode);
  if (officialMatch) return officialMatch;

  const data = (await fetchJson(
    `${PRODUCT_API}/api/v2/product/${encodeURIComponent(barcode)}.json?fields=${FIELDS}`,
    OPEN_FOOD_FACTS_TIMEOUT_MS,
    signal,
  )) as { status?: number; product?: ApiProduct };

  if (data.status !== 1 || !data.product) return null;
  return toSearchProduct(data.product, 'global');
}
