export const RAMADAN_MODE_KEY = 'macro-ramadan-mode-v1';

export const STANDARD_MEAL_ORDER = ['الفطور', 'الغداء', 'العشاء', 'وجبة خفيفة'] as const;
export const RAMADAN_MEAL_ORDER = ['العشاء', 'الغداء', 'الفطور', 'وجبة خفيفة'] as const;

export function orderedMealNames(isRamadan: boolean, customMeals: readonly string[] = []): string[] {
  const standard = isRamadan ? RAMADAN_MEAL_ORDER : STANDARD_MEAL_ORDER;
  const custom = customMeals.filter((meal) => !STANDARD_MEAL_ORDER.includes(meal as typeof STANDARD_MEAL_ORDER[number]));
  return [...standard, ...custom];
}

