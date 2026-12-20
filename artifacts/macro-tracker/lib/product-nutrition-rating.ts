import type { FoodProduct } from './foods';

export type ProductNutritionRating = {
  level: 'positive' | 'moderate' | 'caution';
  strength: string;
  note: string;
};

export function rateProductNutrition(food: Pick<FoodProduct, 'protein' | 'fiber' | 'sodium' | 'sugar' | 'saturatedFat' | 'nutritionConfidence'>): ProductNutritionRating {
  const protein = Number.isFinite(food.protein) ? food.protein : null;
  const fiber = typeof food.fiber === 'number' && Number.isFinite(food.fiber) ? food.fiber : null;
  const sodium = typeof food.sodium === 'number' && Number.isFinite(food.sodium) ? food.sodium : null;
  const sugar = typeof food.sugar === 'number' && Number.isFinite(food.sugar) ? food.sugar : null;
  const saturatedFat = typeof food.saturatedFat === 'number' && Number.isFinite(food.saturatedFat) ? food.saturatedFat : null;
  const highProtein = protein !== null && protein >= 10;
  const highFiber = fiber !== null && fiber >= 5;
  const cautionSodium = sodium !== null && sodium >= 1200;
  const cautionSaturatedFat = saturatedFat !== null && saturatedFat >= 5;
  const level = cautionSodium || cautionSaturatedFat
    ? 'caution'
    : (highProtein || highFiber) && food.nutritionConfidence !== 'low'
      ? 'positive'
      : 'moderate';

  const strength = highProtein
    ? `بروتين ${Math.round(protein!)} غ لكل 100 غ`
    : highFiber
      ? `ألياف ${Math.round(fiber!)} غ لكل 100 غ`
      : 'لا تظهر ميزة بارزة للبروتين أو الألياف في البيانات المتاحة';
  const note = cautionSodium
    ? `الصوديوم ${Math.round(sodium!)} ملغ لكل 100 غ`
    : cautionSaturatedFat
      ? `الدهون المشبعة ${Math.round(saturatedFat!)} غ لكل 100 غ`
      : sugar !== null && sugar >= 15
        ? `السكر الكلي ${Math.round(sugar)} غ؛ لا يعني ذلك أنه مضاف`
        : sodium === null || saturatedFat === null
          ? 'بعض القيم غير متوفرة في المصدر؛ راجع ملصق المنتج'
          : 'لا توجد ملاحظة بارزة ضمن القيم المسجلة';

  return { level, strength, note };
}
