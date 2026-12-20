import type { AiRecipeIngredient } from '@workspace/api-client-react';
import type { FoodProduct } from './foods';

export function foodFromAiRecipeIngredient(ingredient: AiRecipeIngredient): FoodProduct {
  return {
    id: `usda-fdc-${ingredient.foodId}`,
    name: ingredient.name,
    brand: 'USDA FoodData Central',
    calories: ingredient.calories,
    protein: ingredient.protein,
    carbs: ingredient.carbs,
    fat: ingredient.fat,
    fiber: ingredient.fiber ?? undefined,
    sugar: ingredient.sugar ?? undefined,
    sodium: ingredient.sodium ?? undefined,
    potassium: ingredient.potassium ?? undefined,
    serving: ingredient.portion,
    nutritionBasis: '100g',
    nutritionComplete: true,
    nutritionConfidence: 'medium',
    nutritionIsApproximate: true,
    source: 'USDA FoodData Central',
    sourceId: ingredient.sourceId,
    sourceUrl: ingredient.sourceUrl,
  };
}
