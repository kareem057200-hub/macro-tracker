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
const EMPTY_OR_UNVERIFIED_CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 100;
const sourceCache = new Map<string, { expiresAt: number; sources: ProductWebSource[] }>();
const GENERIC_PRODUCT_WORDS = new Set([
  'food', 'product', 'nutrition', 'facts', 'label', 'brand', 'pack', 'serving', 'size',
  'calories', 'kcal', '100g', '100ml', 'غذاء', 'منتج', 'تغذية', 'تغذيه', 'حقائق',
  'ملصق', 'حصة', 'حصه', 'حجم', 'سعرات', 'السعرات', 'القيم', 'الغذائية', 'الغذائيه',
  'and', 'the', 'with', 'from', 'for', 'this', 'that', 'per', 'of', 'to', 'in', 'on',
  'at', 'by', 'or', 'as', 'في', 'من', 'او', 'على',
]);
const ARABIC_NUTRITION_QUERY = 'القيم الغذائية السعرات البروتين الكربوهيدرات الدهون';
const ENGLISH_NUTRITION_QUERY = 'nutrition facts calories protein carbs fat';
const MAX_PRODUCT_SEARCH_QUERIES = 3;
const MAX_PRODUCT_SEARCH_SOURCES = 12;
const BRAVE_QUERY_TIMEOUT_MS = 8_000;

function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function normalizeToken(value: string): string {
  let token = value
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[أإآٱ]/gu, 'ا')
    .replace(/ى/gu, 'ي')
    .replace(/ة/gu, 'ه')
    .replace(/\u0640/gu, '')
    .toLocaleLowerCase();

  if (token === 'loaves') return 'loaf';
  if (token === 'berries') return 'berry';
  if (token.length > 5 && token.endsWith('ies')) return `${token.slice(0, -3)}y`;
  if (token.length > 4 && token.endsWith('s') && !/(?:ss|us|is)$/.test(token)) {
    token = token.slice(0, -1);
  }
  return token;
}

function tokens(value: string): string[] {
  const matches = value.match(/[\p{L}\p{N}]+(?:[-'][\p{L}\p{N}]+)*/gu) ?? [];
  const result: string[] = [];
  for (const match of matches) {
    const normalized = normalizeToken(match);
    if (normalized) result.push(normalized);
    if (/[-']/u.test(match)) {
      for (const part of match.split(/[-']/u)) {
        const normalizedPart = normalizeToken(part);
        if (normalizedPart) result.push(normalizedPart);
      }
    }
  }
  return result;
}

function informativeTokens(value: string): string[] {
  return [...new Set(tokens(value).filter((token) =>
    token.length >= 2
    && !/^\d+(?:g|gr|kg|ml|l|oz|lb)$/i.test(token)
    && !GENERIC_PRODUCT_WORDS.has(token)
  ))];
}

export type ProductWebQuery = {
  query: string;
  searchLanguage: 'ar' | 'en';
};

export function buildProductWebQueries(
  productName: string,
  brand: string,
  language: 'ar' | 'en',
): ProductWebQuery[] {
  const name = cleanText(productName, 160);
  const maker = cleanText(brand, 100);
  if (!name) return [];

  const identity = `${maker} ${name}`;
  const arabicLetters = (identity.match(/\p{Script=Arabic}/gu) ?? []).length;
  const latinLetters = (identity.match(/[A-Za-z]/gu) ?? []).length;
  const identityLanguage = arabicLetters > latinLetters ? 'ar' : 'en';
  const nameTokens = informativeTokens(name);
  const shortName = nameTokens.slice(0, 3).join(' ');
  const candidates: ProductWebQuery[] = [
    {
      query: [maker, name, identityLanguage === 'ar' ? ARABIC_NUTRITION_QUERY : ENGLISH_NUTRITION_QUERY]
        .filter(Boolean).join(' ').slice(0, 600),
      searchLanguage: identityLanguage,
    },
    {
      query: [name, 'nutrition facts 100g'].filter(Boolean).join(' ').slice(0, 600),
      searchLanguage: 'en',
    },
    {
      query: [
        maker,
        shortName,
        language === 'ar' ? 'القيم الغذائية 100 غ' : 'nutrition label 100g',
      ].filter(Boolean).join(' ').slice(0, 600),
      searchLanguage: language,
    },
  ];

  const seen = new Set<string>();
  return candidates
    .filter((item) => item.query.trim().length > 0)
    .filter((item) => {
      const key = `${item.searchLanguage}:${tokens(item.query).join(' ')}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, MAX_PRODUCT_SEARCH_QUERIES);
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
    const key = url ? canonicalSourceKey(url) : null;
    if (!url || !title || !key || seen.has(key) || snippets.length === 0) continue;
    seen.add(key);
    sources.push({ title, url, snippet: snippets.join('\n').slice(0, 1000) });
    if (sources.length >= 10) break;
  }
  return sources;
}

function canonicalSourceKey(value: string): string {
  try {
    const url = new URL(value);
    url.hash = '';
    for (const key of [...url.searchParams.keys()]) {
      if (/^(?:utm_.+|fbclid|gclid|ref|source)$/i.test(key)) url.searchParams.delete(key);
    }
    return url.toString();
  } catch {
    return value.toLocaleLowerCase();
  }
}

function productSourceScore(
  source: ProductWebSource,
  productName: string,
  brand: string,
): number {
  const sourceTokens = new Set(tokens(`${source.title} ${source.snippet}`));
  const productTokens = informativeTokens(productName);
  const brandTokens = informativeTokens(brand);
  const nameMatches = productTokens.filter((token) => sourceTokens.has(token)).length;
  const brandMatches = brandTokens.filter((token) => sourceTokens.has(token)).length;
  const titleTokens = new Set(tokens(source.title));
  const titleMatches = productTokens.filter((token) => titleTokens.has(token)).length;
  const hasBrand = brandTokens.length === 0 || brandMatches === brandTokens.length;
  return nameMatches * 3 + titleMatches * 2 + brandMatches * 5 - (hasBrand ? 0 : 12);
}

function exactProductMatch(
  source: ProductWebSource,
  productName: string,
  brand: string,
): boolean {
  const sourceTokens = new Set(tokens(`${source.title} ${source.snippet}`));
  const productTokens = informativeTokens(productName);
  const brandTokens = informativeTokens(brand);
  const productMatch = productTokens.length > 0 && productTokens.every((token) => sourceTokens.has(token));
  const brandMatch = brandTokens.length === 0 || brandTokens.every((token) => sourceTokens.has(token));
  return productMatch && brandMatch;
}

function hasCompleteNutritionEvidence(source: ProductWebSource): boolean {
  const text = source.snippet.toLocaleLowerCase();
  const hasCalories = /calor|kcal|energy|السعرات|طاقة/u.test(text);
  const hasProtein = /protein|بروتين/u.test(text);
  const hasCarbs = /carbohydrat|carbs|كربوهيدرات/u.test(text);
  const hasFat = /(?:total\s+)?fat|دهون/u.test(text);
  const hasBasis = /100\s*(?:g|gr|gram|ml|milliliter|مل|غ)|serving\s*size|حجم\s*الحصة|حصة/u.test(text);
  return hasCalories && hasProtein && hasCarbs && hasFat && hasBasis && evidenceNumbers(text).length >= 5;
}

function mergeProductWebSources(
  existing: ProductWebSource[],
  incoming: ProductWebSource[],
  productName: string,
  brand: string,
): ProductWebSource[] {
  const byUrl = new Map<string, ProductWebSource>();
  for (const source of [...existing, ...incoming]) {
    const key = canonicalSourceKey(source.url);
    const current = byUrl.get(key);
    if (!current) {
      byUrl.set(key, source);
      continue;
    }
    const snippets = [...new Set([
      ...current.snippet.split('\n'),
      ...source.snippet.split('\n'),
    ].map((snippet) => cleanText(snippet, 700)).filter(Boolean))];
    byUrl.set(key, {
      ...current,
      title: current.title.length >= source.title.length ? current.title : source.title,
      snippet: snippets.join('\n').slice(0, 1400),
    });
  }
  return [...byUrl.values()]
    .sort((a, b) => productSourceScore(b, productName, brand) - productSourceScore(a, productName, brand))
    .slice(0, MAX_PRODUCT_SEARCH_SOURCES);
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

function withTimeout<T>(
  work: Promise<T>,
  milliseconds: number,
  controller?: AbortController,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error('Brave product search timed out'));
      controller?.abort();
    }, milliseconds);
  });
  return Promise.race([work, timeout]).finally(() => { if (timer) clearTimeout(timer); });
}

export async function searchProductWeb(
  productName: string,
  brand: string,
  language: 'ar' | 'en',
): Promise<ProductWebSource[]> {
  const queries = buildProductWebQueries(productName, brand, language);
  if (queries.length === 0) return [];

  const cacheKey = `${language}:${informativeTokens(productName).join(' ')}:${informativeTokens(brand).join(' ')}`;
  const now = Date.now();
  const cached = sourceCache.get(cacheKey);
  if (cached && cached.expiresAt > now) return cached.sources;

  const connectors = new ReplitConnectors();
  const proxyFetch = connectors.createProxyFetch('brave');
  let sources: ProductWebSource[] = [];
  let lastError: unknown;
  const runQuery = (item: ProductWebQuery): Promise<ProductWebSource[]> => {
    const controller = new AbortController();
    return withTimeout((async () => {
    const params = new URLSearchParams({
      q: item.query,
      country: 'SA',
      search_lang: item.searchLanguage,
      count: '8',
      maximum_number_of_urls: '8',
      maximum_number_of_snippets_per_url: '4',
      maximum_number_of_snippets: '24',
      maximum_number_of_tokens: '4500',
      maximum_number_of_tokens_per_url: '1200',
      context_threshold_mode: 'lenient',
      enable_source_metadata: 'true',
    });
    const response = await proxyFetch(
      `/res/v1/llm/context?${params.toString()}`,
      { method: 'GET', headers: { Accept: 'application/json' }, signal: controller.signal },
    );
    if (!response.ok) throw new Error(`Brave product search failed with HTTP ${response.status}`);
    return normalizeProductWebSources(await response.json());
    })(), BRAVE_QUERY_TIMEOUT_MS, controller);
  };
  const hasVerified = (list: ProductWebSource[]) => list.some((source) =>
    exactProductMatch(source, productName, brand) && hasCompleteNutritionEvidence(source)
  );

  // Fast path: most products resolve from the first query. Only when it does not
  // verify do we fan the remaining queries out in parallel (instead of one by one).
  const [firstQuery, ...otherQueries] = queries;
  let firstQueryFailed = false;
  try {
    sources = mergeProductWebSources(sources, await runQuery(firstQuery), productName, brand);
  } catch (error) {
    lastError = error;
    firstQueryFailed = true; // do not hammer a failing or rate-limited provider
  }
  if (!firstQueryFailed && !hasVerified(sources) && otherQueries.length > 0) {
    const settled = await Promise.allSettled(otherQueries.map(runQuery));
    for (const outcome of settled) {
      if (outcome.status === 'fulfilled') {
        sources = mergeProductWebSources(sources, outcome.value, productName, brand);
      } else {
        lastError = outcome.reason;
      }
    }
  }

  if (sources.length === 0 && lastError) throw lastError;

  const hasVerifiedCandidate = sources.some((source) =>
    exactProductMatch(source, productName, brand) && hasCompleteNutritionEvidence(source)
  );
  sourceCache.set(cacheKey, {
    expiresAt: now + (hasVerifiedCandidate ? CACHE_TTL_MS : EMPTY_OR_UNVERIFIED_CACHE_TTL_MS),
    sources,
  });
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
