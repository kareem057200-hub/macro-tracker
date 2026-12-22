import type { FoodProduct, FoodSearchProduct } from './foods';
import { saudiMarketCatalogRows } from './saudi-market-products-data';

type CatalogRow = (typeof saudiMarketCatalogRows)[number] & {
  sourceUrl?: string;
  nutritionCaloriesDerived?: boolean;
  nutritionConfidenceOverride?: 'high' | 'medium' | 'low';
  fiberRaw?: string;
  sugarRaw?: string;
  sodiumRaw?: string;
};

const brands = [
  ['Americana', 'Americana'],
  ['Alshifa', 'الشفاء'],
  ['Al Hatab', 'مخبز الحطب'],
  ['الحطب', 'مخبز الحطب'],
  ['Almarai', 'المراعي'],
  ['المراعي', 'المراعي'],
  ['Nada', 'ندى'],
  ['ندى', 'ندى'],
  ['Arla', 'Arla Protein'],
  ['YoPRO', 'YoPRO'],
  ['L’usine', 'لوزين'],
  ['لوزين', 'لوزين'],
  ['President', 'President'],
  ['Kraft', 'Kraft'],
  ['Puck', 'Puck'],
  ['Philadelphia', 'Philadelphia'],
  ['Frico', 'Frico'],
  ['Sadia', 'Sadia'],
  ['Seara', 'Seara'],
  ['Dari', 'Dari'],
  ['Doux', 'Doux'],
  ['Sunbulah', 'سنبلّة'],
  ['الكبير', 'الكبير'],
  ['Siblou', 'Siblou'],
  ['Freshly', 'Freshly'],
  ['Heinz', 'Heinz'],
  ['Nando’s', 'Nando’s'],
  ['Orient Gardens', 'Orient Gardens'],
  ['Tabasco', 'Tabasco'],
  ['Delicio', 'Delicio'],
  ['Goody', 'Goody'],
  ['بيدر', 'بيدر'],
  ['Hellmann’s', 'Hellmann’s'],
  ['Knorr', 'Knorr'],
  ['Lestello', 'Lestello'],
  ['Greens', 'Greens'],
  ['Popchips', 'Popchips'],
  ['American Garden', 'American Garden'],
  ['McVitie’s', 'McVitie’s'],
  ['Lays', 'Lays'],
  ['Quaker', 'Quaker'],
  ['Lindt', 'Lindt'],
  ['Perfetto', 'Perfetto'],
  ['PBfit', 'PBfit'],
  ['Brooklyn', 'Brooklyn'],
  ['Pro Puffs', 'Pro Puffs'],
  ['باجة', 'باجة'],
  ['Lotus', 'Lotus Biscoff'],
  ['Peanut Butter & Co', 'Peanut Butter & Co'],
  ['Jack Link’s', 'Jack Link’s'],
  ['Gym Bod', 'Gym Bod'],
  ['Quest', 'Quest'],
  ['Mars', 'Mars'],
  ['Snickers', 'Snickers'],
  ['Grenade', 'Grenade'],
  ['Power Crunch', 'Power Crunch'],
  ['Barebells', 'Barebells'],
  ['Alasature', 'Alasature'],
  ['Lenny & Larry’s', 'Lenny & Larry’s'],
  ['Fade Fit', 'Fade Fit'],
] as const;

function deriveBrand(row: CatalogRow): string {
  const haystack = `${row.name} ${row.packageBasis}`.toLocaleLowerCase();
  const match = brands.find(([marker]) => haystack.includes(marker.toLocaleLowerCase()));
  if (match) return match[1];
  if (haystack.includes('نادك')) return 'نادك';
  if (haystack.includes('yopro')) return 'YoPRO';
  if (haystack.includes('بلبن')) return 'بلبن';
  if (haystack.includes('الأمراء')) return 'الأمراء';
  if (haystack.includes('النقطة الخضراء')) return 'Green Spot';
  return '';
}

function parseExactNumber(value: string): number | null {
  const normalized = value.trim().replace(/^~\s*/, '');
  if (/^0+(?:\.0+)?%$/.test(normalized)) return 0;
  if (!/^\d+(?:\.\d+)?$/.test(normalized)) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function barcodeList(raw: string): string[] {
  return [...new Set(raw.match(/\d{8,14}/g) ?? [])];
}

function productId(row: CatalogRow, index: number): string {
  const identity = `${row.name}|${row.brand || deriveBrand(row)}|${row.packageBasis}`
    .normalize('NFKC')
    .toLocaleLowerCase();
  let hash = 0x811c9dc5;
  for (let i = 0; i < identity.length; i++) {
    hash = Math.imul(hash ^ identity.charCodeAt(i), 0x01000193);
  }
  return `saudi-market-${(hash >>> 0).toString(36)}-${index + 1}`;
}

function nutritionBasis(row: CatalogRow): FoodProduct['nutritionBasis'] {
  if (/100\s*مل/.test(row.packageBasis)) return '100ml';
  if (/100\s*غ/.test(row.packageBasis)) return '100g';
  return 'serving';
}

function per100Factor(row: CatalogRow): number {
  if (nutritionBasis(row) !== 'serving') return 1;
  const servingAmount = row.packageBasis.match(/(\d+(?:[.,]\d+)?)\s*(?:غ|مل)/);
  if (!servingAmount) return 1;
  const amount = Number(servingAmount[1].replace(',', '.'));
  return amount > 0 ? 100 / amount : 1;
}

function per100Value(value: number | null, factor: number): number | undefined {
  return value === null ? undefined : Number((value * factor).toFixed(4));
}

function servingUnit(row: CatalogRow): string {
  const basis = row.packageBasis;
  for (const unit of ['شريحة', 'قطعة', 'حبة', 'كوب', 'بار', 'كيس', 'عبوة', 'حصة']) {
    if (basis.includes(unit)) return unit;
  }
  return 'حصة';
}

function packageQuantity(row: CatalogRow): string | undefined {
  const parenthetical = row.packageBasis.match(/\(([^)]*(?:عبوة|كيس|وزن|حجم)[^)]*)\)/);
  if (parenthetical) return parenthetical[1].trim();
  const packageValue = row.packageBasis.match(/(?:عبوة|كيس|بار)\s*(\d+(?:[.,]\d+)?)\s*(غ|مل|كجم|لتر)/);
  return packageValue ? `${packageValue[1]} ${packageValue[2]}` : undefined;
}

function reasonFor(row: CatalogRow): string {
  if (row.sourceUrl) {
    const derivedCalories = row.nutritionCaloriesDerived
      ? ' السعرات محسوبة من الماكروز المنشورة وليست قيمة طاقة معروضة على صفحة الشركة.'
      : '';
    const note = row.note ? ` ${row.note}` : '';
    return `مصدر رسمي: ${row.sourceMention || deriveBrand(row)}. أساس القيم: ${row.packageBasis}.${derivedCalories}${note}`;
  }
  const source = row.sourceMention ? `المصدر المذكور: ${row.sourceMention}. ` : '';
  const note = row.note ? `${row.note} ` : '';
  return `كتالوج المقاضي المرفق (ديسمبر 2026). ${source}${note}راجع ملصق المنتج عند اختلاف الإصدار أو حجم العبوة.`;
}

const rawRecords = saudiMarketCatalogRows.map((row: CatalogRow, index) => {
  const values = {
    calories: parseExactNumber(row.caloriesRaw),
    protein: parseExactNumber(row.proteinRaw),
    carbs: parseExactNumber(row.carbsRaw),
    fat: parseExactNumber(row.fatRaw),
  };
  const extraFactor = per100Factor(row);
  const optionalNutrients = {
    fiber: per100Value(row.fiberRaw ? parseExactNumber(row.fiberRaw) : null, extraFactor),
    sugar: per100Value(row.sugarRaw ? parseExactNumber(row.sugarRaw) : null, extraFactor),
    sodium: per100Value(row.sodiumRaw ? parseExactNumber(row.sodiumRaw) : null, extraFactor),
  };
  const missingNutrition = [
    values.calories === null ? 'السعرات' : '',
    values.protein === null ? 'البروتين' : '',
    values.carbs === null ? 'الكربوهيدرات' : '',
    values.fat === null ? 'الدهون' : '',
  ].filter(Boolean);
  const hasUnresolvedNote = /تحقق|تحتاج مطابقة|لم يحدد الاسم|غير مؤكدة|تضارب|متعارض|نسخة دولية/i.test(row.note);
  const barcodeAliases = barcodeList(row.barcodeRaw);
  const common = {
    id: productId(row, index),
    name: row.name,
    brand: row.brand || deriveBrand(row),
    ...(barcodeAliases[0] ? { barcode: barcodeAliases[0] } : {}),
    ...(barcodeAliases.length > 1 ? { barcodeAliases: barcodeAliases.slice(1) } : {}),
    ...(packageQuantity(row) ? { packageQuantity: packageQuantity(row) } : {}),
    source: 'manual' as const,
    catalog: 'saudi' as const,
    marketCountry: 'Saudi Arabia' as const,
    sourceId: `saudi-market-catalog-2026-${index + 1}`,
    ...(row.sourceUrl ? { sourceUrl: row.sourceUrl } : {}),
    nutritionConfidenceReason: reasonFor(row),
  };

  if (missingNutrition.length > 0 || hasUnresolvedNote) {
    const unresolvedFields = missingNutrition.length > 0
      ? missingNutrition
      : ['التحقق من بيانات العبوة'];
    return {
      ...common,
      nutritionComplete: false as const,
      nutritionConfidence: 'low' as const,
      missingNutrition: unresolvedFields,
    };
  }

  const approximate = [row.caloriesRaw, row.proteinRaw, row.carbsRaw, row.fatRaw]
    .some((value) => value.includes('~')) || /تقريب/i.test(row.note);
  return {
    ...common,
    ...values as { calories: number; protein: number; carbs: number; fat: number },
    ...(optionalNutrients.fiber === undefined ? {} : { fiber: optionalNutrients.fiber }),
    ...(optionalNutrients.sugar === undefined ? {} : { sugar: optionalNutrients.sugar }),
    ...(optionalNutrients.sodium === undefined ? {} : { sodium: optionalNutrients.sodium }),
    nutritionBasis: nutritionBasis(row),
    ...(nutritionBasis(row) === 'serving'
      ? { serving: row.packageBasis, servingUnit: servingUnit(row) }
      : {}),
    nutritionComplete: true as const,
    nutritionConfidence: row.nutritionConfidenceOverride ?? (
      approximate ? 'low' as const : row.sourceUrl ? 'high' as const : 'medium' as const
    ),
    nutritionIsApproximate: approximate,
  };
}) as FoodSearchProduct[];

const duplicateNadaPlainIndex = 30;
const canonicalNadaPlainIndex = 13;
const canonicalNadaPlain = rawRecords[canonicalNadaPlainIndex];
if (canonicalNadaPlain) {
  canonicalNadaPlain.searchAliases = [
    ...(canonicalNadaPlain.searchAliases ?? []),
    saudiMarketCatalogRows[duplicateNadaPlainIndex].name,
  ];
}

export const saudiMarketProducts: FoodSearchProduct[] = rawRecords
  .filter((_food, index) => index !== duplicateNadaPlainIndex);

export const saudiMarketFoodByBarcode = new Map<string, FoodSearchProduct>();
for (const food of saudiMarketProducts) {
  for (const barcode of [food.barcode, ...('barcodeAliases' in food ? food.barcodeAliases ?? [] : [])]) {
    if (barcode && !saudiMarketFoodByBarcode.has(barcode)) {
      saudiMarketFoodByBarcode.set(barcode, food);
    }
  }
}
