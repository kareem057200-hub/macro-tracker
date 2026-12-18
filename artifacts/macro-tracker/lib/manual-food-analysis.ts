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

export function productPhotoAnalysisPayload(frontPhotoBase64: string, labelPhotoBase64: string) {
  return {
    identificationOnly: Boolean(frontPhotoBase64 && !labelPhotoBase64),
    frontImageBase64: frontPhotoBase64 || undefined,
    frontImageMimeType: frontPhotoBase64 ? 'image/jpeg' as const : undefined,
    nutritionLabelImageBase64: labelPhotoBase64 || undefined,
    nutritionLabelImageMimeType: labelPhotoBase64 ? 'image/jpeg' as const : undefined,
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

function searchTokens(value: string): Set<string> {
  return new Set((value.toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
    .map((token) => token.length > 4 && token.endsWith('s') ? token.slice(0, -1) : token));
}

export function rankProductMatches<T extends { id: string; barcode?: string; name: string; brand: string }>(
  products: T[],
  productName: string,
  brand: string,
): T[] {
  const expectedName = searchTokens(productName);
  const expectedBrand = searchTokens(brand);
  const score = (product: T) => {
    const nameTokens = searchTokens(product.name);
    const brandTokens = searchTokens(product.brand);
    const nameOverlap = [...expectedName].filter((token) => nameTokens.has(token)).length;
    const brandOverlap = [...expectedBrand].filter((token) => brandTokens.has(token)).length;
    return nameOverlap * 3 + brandOverlap * 2;
  };
  const seen = new Set<string>();
  return products
    .filter((product) => {
      const key = product.barcode || product.id;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => score(b) - score(a));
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
