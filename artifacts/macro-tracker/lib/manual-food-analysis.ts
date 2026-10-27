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
    nutritionConfidenceReason: `${analysis.sourceType === 'catalog' ? 'مرجع غذائي' : 'مساعدة الذكاء الاصطناعي'}: ${analysis.notes}`,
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
