export type NutritionValues = { calories: number; protein: number; carbs: number; fat: number };
export function normalizeNutritionLabel(values: NutritionValues, labelAmount: number): NutritionValues {
  if (!Number.isFinite(labelAmount) || labelAmount <= 0 || labelAmount > 100000)
    throw new Error('أدخل الكمية التي تخصها القيم، أكبر من صفر وحتى 100000 غ أو مل.');
  const result = {} as NutritionValues;
  for (const key of ['calories', 'protein', 'carbs', 'fat'] as const) {
    const value = values[key] * 100 / labelAmount;
    if (!Number.isFinite(value) || value < 0 || value > (key === 'calories' ? 1200 : 100))
      throw new Error('راجع القيم والكمية المرجعية؛ القيم بعد التحويل لكل 100 غير صالحة.');
    result[key] = value;
  }
  return result;
}
export function nutritionForLabel(values: NutritionValues, specifiedAmount: number): NutritionValues {
  if (!Number.isFinite(specifiedAmount) || specifiedAmount <= 0 || specifiedAmount > 100000)
    throw new Error('أدخل كمية صحيحة أكبر من صفر.');
  return {
    calories: values.calories * specifiedAmount / 100,
    protein: values.protein * specifiedAmount / 100,
    carbs: values.carbs * specifiedAmount / 100,
    fat: values.fat * specifiedAmount / 100,
  };
}
