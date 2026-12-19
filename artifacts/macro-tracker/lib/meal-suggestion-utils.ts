export function suggestedPortionGrams(
  caloriesPer100: number,
  fatPer100: number,
  carbsPer100: number,
  calorieBudget: number,
): number | null {
  if (
    !Number.isFinite(caloriesPer100) || caloriesPer100 <= 0 ||
    !Number.isFinite(fatPer100) || fatPer100 < 0 ||
    !Number.isFinite(carbsPer100) || carbsPer100 < 0 ||
    !Number.isFinite(calorieBudget) || calorieBudget <= 0
  ) return null;

  let minimum = 30;
  let maximum = 250;
  if (fatPer100 >= 70 || (caloriesPer100 >= 800 && fatPer100 >= 60)) {
    // Oil and concentrated fat: use teaspoon-sized portions, not meal-sized weights.
    minimum = 3;
    maximum = 20;
  } else if (caloriesPer100 >= 450 || (carbsPer100 >= 60 && caloriesPer100 >= 280)) {
    // Nuts, spreads, dry grains and other calorie-dense foods.
    minimum = 10;
    maximum = 100;
  }

  if (calorieBudget < caloriesPer100 * minimum / 100) return null;
  const estimated = Math.floor((calorieBudget / caloriesPer100 * 100) / 5) * 5;
  return Math.max(minimum, Math.min(maximum, estimated));
}

export type MealEntryGroup<T> = {
  id: string;
  date: string;
  name: string;
  entries: T[];
};

export function groupEntriesByMeal<T extends { date: string; meal: string }>(
  entries: T[],
  firstDate: string,
  lastDate: string,
): MealEntryGroup<T>[] {
  const groups = new Map<string, MealEntryGroup<T>>();
  for (const entry of entries) {
    const name = entry.meal.trim();
    if (entry.date < firstDate || entry.date > lastDate || !name) continue;
    const id = JSON.stringify([entry.date, name]);
    const group = groups.get(id) ?? { id, date: entry.date, name, entries: [] };
    group.entries.push(entry);
    groups.set(id, group);
  }
  return [...groups.values()];
}
