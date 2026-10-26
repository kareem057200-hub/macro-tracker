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
};

const FIELDS =
  'code,product_name,product_name_ar,brands,nutriments,image_front_url,quantity,serving_size';

function numberValue(value: number | string | undefined): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

function toFood(product: ApiProduct): FoodProduct | null {
  const name = product.product_name_ar?.trim() || product.product_name?.trim();
  if (!name) return null;

  const nutrients = product.nutriments ?? {};
  const calories =
    numberValue(nutrients['energy-kcal_100g']) ||
    Math.round(numberValue(nutrients['energy_100g']) / 4.184);

  return {
    id: product.code || `${name}-${Date.now()}`,
    name,
    brand: product.brands?.split(',')[0]?.trim() || '',
    calories: Math.round(calories),
    protein: numberValue(nutrients['proteins_100g']),
    carbs: numberValue(nutrients['carbohydrates_100g']),
    fat: numberValue(nutrients['fat_100g']),
    barcode: product.code,
    image: product.image_front_url,
    serving: product.serving_size || product.quantity,
    source: 'Open Food Facts',
  };
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url);
  if (!response.ok) throw new Error('تعذر الاتصال بقاعدة المنتجات.');
  return response.json();
}

export async function searchFoods(term: string): Promise<FoodProduct[]> {
  const query = new URLSearchParams({
    search_terms: term,
    search_simple: '1',
    action: 'process',
    json: '1',
    page_size: '24',
    fields: FIELDS,
  });
  const data = (await fetchJson(
    `https://world.openfoodfacts.org/cgi/search.pl?${query.toString()}`,
  )) as { products?: ApiProduct[] };

  return (data.products ?? []).map(toFood).filter((food): food is FoodProduct => !!food);
}

export async function getFoodByBarcode(barcode: string): Promise<FoodProduct | null> {
  const data = (await fetchJson(
    `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=${FIELDS}`,
  )) as { status?: number; product?: ApiProduct };

  if (data.status !== 1 || !data.product) return null;
  return toFood(data.product);
}
