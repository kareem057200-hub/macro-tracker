import type { DiaryEntry } from '@/context/MacroContext';

export type YesterdayMealOption = {
  meal: string;
  entries: DiaryEntry[];
  calories: number;
  protein: number;
};

const REPEATABLE_MEALS = ['الفطور', 'الغداء', 'العشاء'];

/** Offers only complete breakfast, lunch, or dinner groups from the previous calendar day. */
export function yesterdayMealOptions(entries: DiaryEntry[], targetDate: string): YesterdayMealOption[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) return [];
  const date = new Date(`${targetDate}T12:00:00`);
  if (Number.isNaN(date.getTime())) return [];
  const normalizedTargetDate = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
  if (normalizedTargetDate !== targetDate) return [];
  date.setDate(date.getDate() - 1);
  const yesterday = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');

  return REPEATABLE_MEALS.flatMap((meal) => {
    const mealEntries = entries.filter((entry) => entry.date === yesterday && entry.meal === meal);
    if (!mealEntries.length) return [];
    return [{
      meal,
      entries: mealEntries,
      calories: mealEntries.reduce((total, entry) => total + entry.calories, 0),
      protein: Math.round(mealEntries.reduce((total, entry) => total + entry.protein, 0) * 10) / 10,
    }];
  });
}
