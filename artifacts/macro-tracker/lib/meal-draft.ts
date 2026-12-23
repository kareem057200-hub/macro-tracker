import { displayLocale, localizedArray } from '@/lib/translation-runtime';
import type { DiaryEntry } from '@/context/MacroContext';
import { foodAmountScale, type FoodProduct } from '@/lib/foods';

export type DraftItem = { id: string; food: FoodProduct; grams: number };
export type MacroTotals = { calories: number; protein: number; carbs: number; fat: number };

export const DEFAULT_MEALS = ['الفطور', 'الغداء', 'العشاء', 'وجبة خفيفة'];
export const WEEKDAY_NAMES = localizedArray(['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']);

export function draftId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/** Same rounding rules as MacroContext.addFoods, so previews match saved entries. */
export function macrosFor(food: FoodProduct, grams: number): MacroTotals {
  const scale = foodAmountScale(food, grams);
  return {
    calories: Math.round(food.calories * scale),
    protein: Math.round(food.protein * scale * 10) / 10,
    carbs: Math.round(food.carbs * scale * 10) / 10,
    fat: Math.round(food.fat * scale * 10) / 10,
  };
}

export function sumDraft(items: DraftItem[]): MacroTotals {
  return items.reduce<MacroTotals>((sum, item) => {
    const m = macrosFor(item.food, item.grams);
    return {
      calories: sum.calories + m.calories,
      protein: sum.protein + m.protein,
      carbs: sum.carbs + m.carbs,
      fat: sum.fat + m.fat,
    };
  }, { calories: 0, protein: 0, carbs: 0, fat: 0 });
}

export function groupDiaryDays(entries: DiaryEntry[]): { date: string; entries: DiaryEntry[]; totals: MacroTotals }[] {
  const byDate = new Map<string, DiaryEntry[]>();
  for (const entry of entries) {
    const day = byDate.get(entry.date) ?? [];
    day.push(entry);
    byDate.set(entry.date, day);
  }

  return [...byDate.entries()]
    .sort(([left], [right]) => right.localeCompare(left))
    .map(([date, dayEntries]) => ({
      date,
      entries: dayEntries,
      totals: dayEntries.reduce<MacroTotals>((sum, entry) => ({
        calories: sum.calories + entry.calories,
        protein: sum.protein + entry.protein,
        carbs: sum.carbs + entry.carbs,
        fat: sum.fat + entry.fat,
      }), { calories: 0, protein: 0, carbs: 0, fat: 0 }),
    }));
}

export function dateFromKey(key: string): Date {
  return new Date(`${key}T12:00:00`);
}

export function keyFromDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function shiftDateKey(key: string, days: number): string {
  const date = dateFromKey(key);
  date.setDate(date.getDate() + days);
  return keyFromDate(date);
}

export function isValidDateKey(key: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const date = dateFromKey(key);
  return !Number.isNaN(date.getTime()) && keyFromDate(date) === key;
}

export function formatDateKey(key: string, withYear = false): string {
  if (!isValidDateKey(key)) return key;
  return dateFromKey(key).toLocaleDateString(displayLocale(), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(withYear ? { year: 'numeric' as const } : {}),
  });
}

export type RecentFood = { food: FoodProduct; lastGrams: number; lastUsed: string; uses: number };

/**
 * Derived from the real diary. Entries are prepended on save, so array order
 * (index 0 newest) breaks ties between entries logged on the same date.
 */
export function recentFoodsFromEntries(entries: DiaryEntry[], limit = 30): RecentFood[] {
  const indexed = entries.map((entry, index) => ({ entry, index }));
  indexed.sort((a, b) => b.entry.date.localeCompare(a.entry.date) || a.index - b.index);
  const map = new Map<string, RecentFood>();
  for (const { entry } of indexed) {
    const key = entry.food.barcode || entry.food.id;
    const existing = map.get(key);
    if (existing) existing.uses += 1;
    else map.set(key, { food: entry.food, lastGrams: entry.grams, lastUsed: entry.date, uses: 1 });
  }
  return [...map.values()].slice(0, limit);
}

export function draftFromEntries(entries: DiaryEntry[]): DraftItem[] {
  return entries.map((entry) => ({ id: draftId(), food: entry.food, grams: entry.grams }));
}

