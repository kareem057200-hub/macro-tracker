import type { FoodProduct } from './foods';

/** Keep diary snapshots lean while retaining the exact nutrition used to log the meal. */
export function compactDiaryFood(food: FoodProduct): FoodProduct {
  return {
    id: food.id,
    name: food.name,
    brand: food.brand,
    calories: food.calories,
    protein: food.protein,
    carbs: food.carbs,
    fat: food.fat,
    ...(food.fiber === undefined ? {} : { fiber: food.fiber }),
    ...(food.sugar === undefined ? {} : { sugar: food.sugar }),
    ...(food.sodium === undefined ? {} : { sodium: food.sodium }),
    ...(food.potassium === undefined ? {} : { potassium: food.potassium }),
    ...(food.iron === undefined ? {} : { iron: food.iron }),
    ...(food.vitaminB12 === undefined ? {} : { vitaminB12: food.vitaminB12 }),
    ...(food.calcium === undefined ? {} : { calcium: food.calcium }),
    ...(food.vitaminD === undefined ? {} : { vitaminD: food.vitaminD }),
    ...(food.saturatedFat === undefined ? {} : { saturatedFat: food.saturatedFat }),
    ...(food.barcode === undefined ? {} : { barcode: food.barcode }),
    ...(food.servingUnit === undefined ? {} : { servingUnit: food.servingUnit }),
    ...(food.nutritionIsApproximate === undefined ? {} : { nutritionIsApproximate: food.nutritionIsApproximate }),
    ...(food.nutritionConfidence === undefined ? {} : { nutritionConfidence: food.nutritionConfidence }),
    ...(food.nutritionConfidenceReason === undefined ? {} : { nutritionConfidenceReason: food.nutritionConfidenceReason }),
    ...(food.nutritionBasis === undefined ? {} : { nutritionBasis: food.nutritionBasis }),
    ...(food.nutritionComplete === undefined ? {} : { nutritionComplete: food.nutritionComplete }),
    source: food.source,
    ...(food.sourceId === undefined ? {} : { sourceId: food.sourceId }),
    ...(food.sourceUrl === undefined ? {} : { sourceUrl: food.sourceUrl }),
  };
}

export function compactDiaryEntries<T extends { food: FoodProduct }>(entries: T[]): T[] {
  return entries.map((entry) => ({ ...entry, food: compactDiaryFood(entry.food) }));
}

export function shouldSaveAsCustomFood(food: FoodProduct, saveAsCustom = true): boolean {
  return saveAsCustom && food.source === 'manual';
}
