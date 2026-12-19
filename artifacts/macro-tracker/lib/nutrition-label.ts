// Dependency-free bridge (keeps this module runnable in node tests); lib/i18n.tsx installs the translator.
const tx = (source: string, ...values: unknown[]): string => {
  const t = (globalThis as { __macrosTx?: (s: string, ...v: unknown[]) => string }).__macrosTx;
  return t ? t(source, ...values) : source.replace(/\{(\d+)\}/g, (m, i) => (Number(i) < values.length ? String(values[Number(i)]) : m));
};
export type NutritionValues = { calories: number; protein: number; carbs: number; fat: number };
export const MAX_DIARY_AMOUNT = 10_000;
export const MAX_LABEL_REFERENCE_AMOUNT = 10_000;

export function normalizeNutritionLabel(values: NutritionValues, labelAmount: number): NutritionValues {
  if (!Number.isFinite(labelAmount) || labelAmount <= 0 || labelAmount > MAX_LABEL_REFERENCE_AMOUNT)
    throw new Error(tx('أدخل الكمية التي تخصها القيم، أكبر من صفر وحتى 10000 غ أو مل.'));
  const result = {} as NutritionValues;
  for (const key of ['calories', 'protein', 'carbs', 'fat'] as const) {
    const value = values[key] * 100 / labelAmount;
    if (!Number.isFinite(value) || value < 0 || value > (key === 'calories' ? 1200 : 100))
      throw new Error(tx('راجع القيم والكمية المرجعية؛ القيم بعد التحويل لكل 100 غير صالحة.'));
    result[key] = value;
  }
  return result;
}
export function nutritionForLabel(values: NutritionValues, specifiedAmount: number): NutritionValues {
  if (!Number.isFinite(specifiedAmount) || specifiedAmount <= 0 || specifiedAmount > MAX_DIARY_AMOUNT)
    throw new Error(tx('أدخل كمية صحيحة أكبر من صفر.'));
  return {
    calories: values.calories * specifiedAmount / 100,
    protein: values.protein * specifiedAmount / 100,
    carbs: values.carbs * specifiedAmount / 100,
    fat: values.fat * specifiedAmount / 100,
  };
}
