import type { FoodSearchProduct } from './foods';

export type AppBackupPayload = {
  format: 'macro-tracker-backup';
  version: 1;
  exportedAt: string;
  snapshot: unknown;
  favorites: FoodSearchProduct[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function optionalString(value: unknown, maxLength: number) {
  return typeof value === 'string' && value.length <= maxLength ? value : undefined;
}

function safeFavorite(value: unknown): FoodSearchProduct | null {
  if (!isRecord(value) || typeof value.id !== 'string' || value.id.length > 180 ||
      typeof value.name !== 'string' || !value.name.trim() || value.name.length > 160 ||
      typeof value.brand !== 'string' || value.brand.length > 120 ||
      !['Open Food Facts', 'USDA FoodData Central', 'manual'].includes(String(value.source))) return null;
  const safe: Record<string, unknown> = {
    id: value.id,
    name: value.name.trim(),
    brand: value.brand,
    source: value.source,
    barcode: optionalString(value.barcode, 64),
    barcodeAliases: Array.isArray(value.barcodeAliases)
      ? value.barcodeAliases.filter((item): item is string => typeof item === 'string' && /^\d{8,14}$/.test(item)).slice(0, 10)
      : undefined,
    image: typeof value.image === 'string' && value.image.startsWith('https://') ? value.image.slice(0, 2000) : undefined,
    serving: optionalString(value.serving, 160),
    servingUnit: optionalString(value.servingUnit, 40),
    packageQuantity: optionalString(value.packageQuantity, 100),
    nutritionBasis: value.nutritionBasis === '100ml' || value.nutritionBasis === 'serving' ? value.nutritionBasis : '100g',
    sourceId: optionalString(value.sourceId, 200),
    sourceUrl: typeof value.sourceUrl === 'string' && value.sourceUrl.startsWith('https://') ? value.sourceUrl.slice(0, 2000) : undefined,
    nutritionConfidence: ['high', 'medium', 'low'].includes(String(value.nutritionConfidence)) ? value.nutritionConfidence : undefined,
    nutritionConfidenceReason: optionalString(value.nutritionConfidenceReason, 500),
    nutritionIsApproximate: value.nutritionIsApproximate === true,
    nutritionComplete: value.nutritionComplete === false ? false : true,
  };
  if (value.nutritionComplete === false) {
    safe.nutritionComplete = false;
    safe.nutritionConfidence = 'low';
    safe.nutritionConfidenceReason = optionalString(value.nutritionConfidenceReason, 500) ?? 'Nutrition is incomplete.';
    safe.missingNutrition = Array.isArray(value.missingNutrition)
      ? value.missingNutrition.filter((item): item is string => typeof item === 'string').slice(0, 20)
      : [];
    return safe as FoodSearchProduct;
  }
  const macroKeys = ['calories', 'protein', 'carbs', 'fat'] as const;
  if (macroKeys.some((key) => typeof value[key] !== 'number' || !Number.isFinite(value[key]) || (value[key] as number) < 0 || (value[key] as number) > 100_000)) {
    return null;
  }
  Object.assign(safe, Object.fromEntries(macroKeys.map((key) => [key, value[key]])));
  for (const key of ['fiber', 'sugar', 'saturatedFat', 'sodium', 'potassium', 'iron', 'vitaminB12', 'calcium', 'vitaminD'] as const) {
    const valueAtKey = value[key];
    if (valueAtKey === undefined || valueAtKey === null) continue;
    if (typeof valueAtKey !== 'number' || !Number.isFinite(valueAtKey) || valueAtKey < 0 || valueAtKey > 100_000) return null;
    safe[key] = valueAtKey;
  }
  if (value.catalog === 'saudi' || value.catalog === 'global') safe.catalog = value.catalog;
  if (Array.isArray(value.servingOptions)) {
    safe.servingOptions = value.servingOptions
      .filter((item): item is { label: string; grams: number } =>
        isRecord(item) && typeof item.label === 'string' && item.label.length <= 100 &&
        typeof item.grams === 'number' && Number.isFinite(item.grams) && item.grams > 0 && item.grams <= 100_000)
      .slice(0, 20);
  }
  return safe as FoodSearchProduct;
}

export function parseAppBackupFile(text: string): AppBackupPayload {
  if (text.length > 10 * 1024 * 1024) throw new Error('Backup file is larger than 10 MB.');
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('The selected file is not valid JSON.');
  }
  if (!isRecord(parsed) || parsed.format !== 'macro-tracker-backup' || parsed.version !== 1 ||
      typeof parsed.exportedAt !== 'string' || !Number.isFinite(Date.parse(parsed.exportedAt)) || !isRecord(parsed.snapshot) ||
      !Array.isArray(parsed.favorites) || parsed.favorites.length > 300) {
    throw new Error('This is not a supported Macroza backup.');
  }
  const favorites = parsed.favorites.map(safeFavorite);
  if (favorites.some((food) => food === null)) throw new Error('The backup contains an invalid favorite.');
  return {
    format: 'macro-tracker-backup',
    version: 1,
    exportedAt: parsed.exportedAt,
    snapshot: parsed.snapshot,
    favorites: favorites as FoodSearchProduct[],
  };
}
