import type { DiaryEntry } from '@/context/MacroContext';

export type YesterdayMealOption = {
  meal: string;
  entries: DiaryEntry[];
  calories: number;
  protein: number;
};

const REPEATABLE_MEALS = ['الفطور', 'الغداء', 'العشاء'];

/** Groups valid diary dates before the target day, newest first. */
export function previousMealDays(entries: DiaryEntry[], beforeDate: string): { date: string; entries: DiaryEntry[] }[] {
  if (!isValidDateKey(beforeDate)) return [];
  const byDate = new Map<string, DiaryEntry[]>();
  for (const entry of entries) {
    if (!isValidDateKey(entry.date) || entry.date >= beforeDate) continue;
    const day = byDate.get(entry.date) ?? [];
    day.push(entry);
    byDate.set(entry.date, day);
  }
  return [...byDate.entries()]
    .sort(([left], [right]) => right.localeCompare(left))
    .map(([date, dayEntries]) => ({ date, entries: dayEntries }));
}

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

function isValidDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return false;
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-') === value;
}
