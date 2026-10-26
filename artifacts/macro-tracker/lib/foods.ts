export type FoodProduct = {
  id: string;
  name: string;
  brand: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  barcode?: string;
  image?: string;
  serving?: string;
  marketCountry?: 'Saudi Arabia';
  nutritionIsApproximate?: boolean;
  source: 'Open Food Facts' | 'manual';
};

type Nutriments = Record<string, number | string | undefined>;
type ApiProduct = {
  code?: string;
  product_name?: string;
  product_name_ar?: string;
  brands?: string;
  nutriments?: Nutriments;
  image_front_url?: string;
  quantity?: string;
  serving_size?: string;
  countries_tags?: string[];
  countries_tags_en?: string[];
};

const FIELDS =
  'code,product_name,product_name_ar,brands,nutriments,image_front_url,quantity,serving_size,countries_tags,countries_tags_en';
const SAUDI_API = 'https://sa-en.openfoodfacts.org';
const GLOBAL_API = 'https://world.openfoodfacts.org';

function nutrientValue(value: number | string | undefined): number | null {
  if (value === undefined || value === '') return null;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function toFood(product: ApiProduct): FoodProduct | null {
  const name = product.product_name_ar?.trim() || product.product_name?.trim();
  if (!name) return null;

  const nutrients = product.nutriments ?? {};
  const kcal = nutrientValue(nutrients['energy-kcal_100g']);
  const energyKj = nutrientValue(nutrients['energy_100g']);
  const protein = nutrientValue(nutrients['proteins_100g']);
  const carbs = nutrientValue(nutrients['carbohydrates_100g']);
  const fat = nutrientValue(nutrients['fat_100g']);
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
  const inSaudiArabia =
    product.countries_tags?.some((country) => country.toLowerCase() === 'en:saudi-arabia') ||
    product.countries_tags_en?.some((country) => country.toLowerCase() === 'saudi arabia');

  return {
    id: product.code || `off-${name.toLocaleLowerCase().replace(/\s+/g, '-')}`,
    name,
    brand: product.brands?.split(',')[0]?.trim() || '',
    calories: Math.round(calories),
    protein,
    carbs,
    fat,
    barcode: product.code,
    image: product.image_front_url,
    serving: product.serving_size || product.quantity,
    marketCountry: inSaudiArabia ? 'Saudi Arabia' : undefined,
    nutritionIsApproximate: isApproximate,
    source: 'Open Food Facts',
  };
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, {
    headers: { 'User-Agent': 'MacroTracker/1.0' },
  });
  if (!response.ok) throw new Error('تعذر الاتصال بقاعدة المنتجات.');
  return response.json();
}

async function searchAt(baseUrl: string, term: string): Promise<FoodProduct[]> {
  const query = new URLSearchParams({
    search_terms: term,
    search_simple: '1',
    action: 'process',
    json: '1',
    page_size: '24',
    fields: FIELDS,
  });
  const data = (await fetchJson(
    `${baseUrl}/cgi/search.pl?${query.toString()}`,
  )) as { products?: ApiProduct[] };

  return (data.products ?? []).map(toFood).filter((food): food is FoodProduct => !!food);
}

export async function searchFoods(term: string): Promise<FoodProduct[]> {
  try {
    const localResults = await searchAt(SAUDI_API, term);
    if (localResults.length > 0) return localResults;
  } catch {
    // The Saudi regional endpoint may be temporarily unavailable. Preserve
    // search by falling back to the same Open Food Facts catalog globally.
  }
  return searchAt(GLOBAL_API, term);
}

export async function getFoodByBarcode(barcode: string): Promise<FoodProduct | null> {
  const data = (await fetchJson(
    `${GLOBAL_API}/api/v2/product/${encodeURIComponent(barcode)}.json?fields=${FIELDS}`,
  )) as { status?: number; product?: ApiProduct };

  if (data.status !== 1 || !data.product) return null;
  return toFood(data.product);
}
