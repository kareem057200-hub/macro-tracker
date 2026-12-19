import type { DiaryEntry } from '@/context/MacroContext';

export const WEEKLY_PROTEIN_TARGET_DAYS = 5;

export const STREAK_BADGES = [
  { days: 3, label: 'بداية قوية' },
  { days: 7, label: 'أسبوع ثبات' },
  { days: 14, label: 'انضباط حقيقي' },
  { days: 30, label: 'بطل ماكروز' },
] as const;

export type WeeklyChallengeProgress = {
  weekStart: string;
  daysCompleted: number;
  targetDays: number;
  completed: boolean;
};

function dateKey(date: Date): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

function validDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00`);
  return !Number.isNaN(date.getTime()) && dateKey(date) === value;
}

export function weeklyChallengeProgress(
  entries: DiaryEntry[],
  proteinGoal: number,
  today: string,
): WeeklyChallengeProgress {
  if (!validDateKey(today)) return { weekStart: today, daysCompleted: 0, targetDays: WEEKLY_PROTEIN_TARGET_DAYS, completed: false };

  const start = new Date(`${today}T12:00:00`);
  start.setDate(start.getDate() - start.getDay());
  const weekStart = dateKey(start);
  const end = new Date(`${today}T12:00:00`);
  const dailyProtein = new Map<string, number>();

  for (const entry of entries) {
    if (entry.date < weekStart || entry.date > today) continue;
    dailyProtein.set(entry.date, (dailyProtein.get(entry.date) ?? 0) + entry.protein);
  }

  let daysCompleted = 0;
  if (Number.isFinite(proteinGoal) && proteinGoal > 0) {
    for (const [date, protein] of dailyProtein) {
      if (validDateKey(date) && protein >= proteinGoal) daysCompleted += 1;
    }
  }

  return {
    weekStart,
    daysCompleted,
    targetDays: WEEKLY_PROTEIN_TARGET_DAYS,
    completed: daysCompleted >= WEEKLY_PROTEIN_TARGET_DAYS,
  };
}

export function earnedStreakBadges(streakDays: number): typeof STREAK_BADGES[number][] {
  const safeDays = Number.isFinite(streakDays) ? Math.max(0, streakDays) : 0;
  return STREAK_BADGES.filter((badge) => safeDays >= badge.days);
}
