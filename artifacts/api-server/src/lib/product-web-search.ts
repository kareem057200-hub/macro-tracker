import { ReplitConnectors } from '@replit/connectors-sdk';

export type ProductWebSource = {
  title: string;
  url: string;
  snippet: string;
};

export type ProductWebNutrition = {
  sourceId: string;
  sourceUrl: string;
  basis: '100g' | '100ml';
  calories: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  fiber: number | null;
  sugar: number | null;
  sodium: number | null;
  potassium: number | null;
};

const CACHE_TTL_MS = 3 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 100;
const sourceCache = new Map<string, { expiresAt: number; sources: ProductWebSource[] }>();
const GENERIC_PRODUCT_WORDS = new Set([
  'food', 'product', 'nutrition', 'facts', 'protein', 'brand', 'pack', 'serving', 'size',
  'غذاء', 'منتج', 'بروتين',
]);

function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function httpsUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    const normalized = url.toString();
    return url.protocol === 'https:' && !url.username && !url.password && normalized.length <= 2000
      ? normalized
      : null;
  } catch {
    return null;
  }
}

export function normalizeProductWebSources(payload: unknown): ProductWebSource[] {
  if (!payload || typeof payload !== 'object') return [];
  const grounding = (payload as { grounding?: unknown }).grounding;
  if (!grounding || typeof grounding !== 'object') return [];
  const generic = (grounding as { generic?: unknown }).generic;
  if (!Array.isArray(generic)) return [];

  const sources: ProductWebSource[] = [];
  const seen = new Set<string>();
  for (const item of generic) {
    if (!item || typeof item !== 'object') continue;
    const source = item as { title?: unknown; url?: unknown; snippets?: unknown };
    const url = httpsUrl(source.url);
    const title = cleanText(source.title, 240);
    const snippets = Array.isArray(source.snippets)
      ? source.snippets.map((snippet) => cleanText(snippet, 700)).filter(Boolean).slice(0, 3)
      : [];
    const key = url?.toLowerCase();
    if (!url || !title || !key || seen.has(key) || snippets.length === 0) continue;
    seen.add(key);
    sources.push({ title, url, snippet: snippets.join('\n').slice(0, 1000) });
    if (sources.length >= 6) break;
  }
  return sources;
}

export function buildProductWebQuery(productName: string, brand: string): string {
  return [...new Set([brand, productName]
    .map((value) => cleanText(value, 120))
    .filter(Boolean))]
    .join(' ')
    .concat(' nutrition facts product label')
    .slice(0, 600);
}

function tokens(value: string): string[] {
  return (value.toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
    .map((token) => token.normalize('NFD').replace(/\p{Diacritic}/gu, ''));
}

function exactProductMatch(
  source: ProductWebSource,
  productName: string,
  brand: string,
): boolean {
  const sourceTokens = new Set(tokens(`${source.title} ${source.snippet}`));
  const productTokens = [...new Set(tokens(productName))]
    .filter((token) => token.length > 2 && !GENERIC_PRODUCT_WORDS.has(token));
  const brandTokens = [...new Set(tokens(brand))]
    .filter((token) => token.length > 2 && !GENERIC_PRODUCT_WORDS.has(token));
  const productMatch = (productTokens.length >= 2 || brandTokens.length > 0)
    && productTokens.every((token) => sourceTokens.has(token));
  const brandMatch = brandTokens.length === 0
    || brandTokens.some((token) => sourceTokens.has(token));
  return productMatch && brandMatch;
}

function evidenceNumbers(evidence: string): number[] {
  return [...evidence.matchAll(/(?:^|[^\d])(\d+(?:[.,]\d+)?)(?!\d)/g)]
    .map((match) => Number(match[1].replace(',', '.')))
    .filter(Number.isFinite);
}

function numberWithEvidence(
  value: unknown,
  evidenceValue: unknown,
  source: ProductWebSource,
  maximum: number,
  nutrientTerms: string[],
): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > maximum) return null;
  if (typeof evidenceValue !== 'string' || !evidenceValue.trim()) return null;
  const evidence = evidenceValue.trim();
  if (!source.snippet.includes(evidence)) return null;
  const normalizedEvidence = evidence.toLocaleLowerCase();
  if (!nutrientTerms.some((term) => normalizedEvidence.includes(term))) return null;
  if (!evidenceNumbers(evidence).some((number) => Math.abs(number - value) < 0.011)) return null;
  return value;
}

export function nutritionFromWebEvidence(
  value: unknown,
  sources: ProductWebSource[],
  productName: string,
  brand: string,
): ProductWebNutrition | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  if (record.productMatch !== 'exact' || typeof record.sourceUrl !== 'string') return null;
  const source = sources.find((item) => item.url === record.sourceUrl);
  if (!source || !exactProductMatch(source, productName, brand)) return null;

  const basisAmount = record.basisAmount;
  const basisUnit = record.basisUnit;
  if (typeof basisAmount !== 'number' || !Number.isFinite(basisAmount) || basisAmount <= 0 || basisAmount > 1000) return null;
  if (basisUnit !== 'g' && basisUnit !== 'ml') return null;

  const evidence = record.evidence && typeof record.evidence === 'object'
    ? record.evidence as Record<string, unknown>
    : {};
  const validAmountEvidence = typeof evidence.basis === 'string'
    && source.snippet.includes(evidence.basis)
    && evidenceNumbers(evidence.basis).some((number) => Math.abs(number - basisAmount) < 0.011)
    && new RegExp(`(?:${basisUnit}|${basisUnit === 'g' ? 'gram(?:s)?' : 'millilit(?:er|re)s?'})`, 'i').test(evidence.basis);
  if (!validAmountEvidence) return null;

  const scale = 100 / basisAmount;
  const normalize = (key: string, maximum: number, nutrientTerms: string[], decimalPlaces = 2) => {
    const raw = numberWithEvidence(record[key], evidence[key], source, maximum, nutrientTerms);
    if (raw === null) return null;
    const normalized = raw * scale;
    const result = Math.round(normalized * (10 ** decimalPlaces)) / (10 ** decimalPlaces);
    return Number.isFinite(result) && result <= maximum ? result : null;
  };
  const nutrition: ProductWebNutrition = {
    sourceId: source.title,
    sourceUrl: source.url,
    basis: basisUnit === 'ml' ? '100ml' : '100g',
    calories: normalize('calories', 1200, ['calorie', 'kcal', 'kilocal', 'سعر', 'طاقة'], 1),
    protein: normalize('protein', 100, ['protein', 'بروتين']),
    carbs: normalize('carbs', 100, ['carbohydrate', 'carbs', 'كربوهيدرات', 'الكربوهيدرات']),
    fat: normalize('fat', 100, ['total fat', 'fat', 'دهون', 'الدهون']),
    fiber: normalize('fiber', 100, ['fiber', 'fibre', 'ألياف', 'الالياف']),
    sugar: normalize('sugar', 100, ['sugar', 'sugars', 'سكر']),
    sodium: normalize('sodium', 100000, ['sodium', 'صوديوم'], 1),
    potassium: normalize('potassium', 100000, ['potassium', 'بوتاسيوم'], 1),
  };
  return Object.values(nutrition).some((item) => typeof item === 'number') ? nutrition : null;
}

export async function searchProductWeb(
  productName: string,
  brand: string,
  language: 'ar' | 'en',
): Promise<ProductWebSource[]> {
  const query = buildProductWebQuery(productName, brand);
  if (!productName.trim() || query === ' nutrition facts product label') return [];

  const cacheKey = `${language}:${query.toLocaleLowerCase()}`;
  const now = Date.now();
  const cached = sourceCache.get(cacheKey);
  if (cached && cached.expiresAt > now) return cached.sources;

  const params = new URLSearchParams({
    q: query,
    country: 'SA',
    search_lang: language,
    count: '6',
    maximum_number_of_urls: '6',
    maximum_number_of_snippets_per_url: '3',
    maximum_number_of_tokens: '3000',
    context_threshold_mode: 'lenient',
  });
  const connectors = new ReplitConnectors();
  const response = await connectors.proxy(
    'brave',
    `/res/v1/llm/context?${params.toString()}`,
    { method: 'GET', headers: { Accept: 'application/json' } },
  );
  if (!response.ok) throw new Error(`Brave product search failed with HTTP ${response.status}`);

  const sources = normalizeProductWebSources(await response.json());
  sourceCache.set(cacheKey, { expiresAt: now + CACHE_TTL_MS, sources });
  for (const [key, item] of sourceCache) {
    if (item.expiresAt <= now) sourceCache.delete(key);
  }
  while (sourceCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = sourceCache.keys().next().value;
    if (oldestKey === undefined) break;
    sourceCache.delete(oldestKey);
  }
  return sources;
}
