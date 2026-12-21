import type { Goals } from '../context/MacroContext';

export const WEEKLY_WEIGHT_SUGGESTION_KEY = 'macro-weekly-weight-suggestion-dismissed-v1';

type WeightRecord = { date: string; kilograms: number };
type FoodRecord = { date: string; calories: number };
type Profile = { age: number; goal: 'lose' | 'maintain' | 'gain'; heightCm?: number };

export type WeeklyWeightSuggestion = {
  id: string;
  start: string;
  end: string;
  currentCalories: number;
  suggestedCalories: number;
  suggestedGoals: Goals;
  previousAverageWeight: number;
  recentAverageWeight: number;
  previousAverageCalories: number;
  recentAverageCalories: number;
  loggedDays: number;
  reason: 'slow' | 'fast' | 'maintain-drift';
};

function dayNumber(key: string) {
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return Number.isFinite(date.getTime()) &&
    date.getUTCFullYear() === year &&
    date.getUTCMonth() + 1 === month &&
    date.getUTCDate() === day
    ? Math.floor(date.getTime() / 86_400_000)
    : null;
}

function dateKey(day: number) {
  return new Date(day * 86_400_000).toISOString().slice(0, 10);
}

function average(values: number[]) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function buildWeeklyWeightSuggestion(input: {
  today: string;
  profile: Profile | null;
  goals: Goals;
  weightLogs: readonly WeightRecord[];
  entries: readonly FoodRecord[];
}): WeeklyWeightSuggestion | null {
  const { today, profile, goals, weightLogs, entries } = input;
  const currentDay = dayNumber(today);
  if (
    currentDay === null ||
    !profile ||
    profile.age < 18 ||
    !['lose', 'maintain', 'gain'].includes(profile.goal) ||
    !Number.isFinite(goals.calories) ||
    goals.calories <= 0 ||
    ![goals.protein, goals.carbs, goals.fat].every((value) => Number.isFinite(value) && value > 0)
  ) return null;

  const previousStart = currentDay - 14;
  const recentStart = currentDay - 7;
  const end = currentDay - 1;
  const ranges = [
    { start: previousStart, end: recentStart - 1 },
    { start: recentStart, end },
  ] as const;
  const loggedByWeek = ranges.map(({ start, end: rangeEnd }) => {
    const perDay = new Map<string, number>();
    for (const entry of entries) {
      const day = dayNumber(entry.date);
      if (day === null || day < start || day > rangeEnd || !Number.isFinite(entry.calories) || entry.calories < 0) continue;
      perDay.set(entry.date, (perDay.get(entry.date) ?? 0) + entry.calories);
    }
    return { days: perDay.size, average: perDay.size ? average([...perDay.values()]) : 0 };
  });
  if (loggedByWeek.some((week) => week.days < 5)) return null;
  if (Math.abs(loggedByWeek[1].average - loggedByWeek[0].average) > 150) return null;

  const weightsByWeek = ranges.map(({ start, end: rangeEnd }) =>
    weightLogs
      .map((record) => ({ day: dayNumber(record.date), value: record.kilograms }))
      .filter((record) => record.day !== null && record.day >= start && record.day <= rangeEnd &&
        Number.isFinite(record.value) && record.value > 0)
      .map((record) => record.value),
  );
  if (weightsByWeek.some((week) => week.length < 3)) return null;
  const previousAverageWeight = average(weightsByWeek[0]);
  const recentAverageWeight = average(weightsByWeek[1]);
  const relativeChange = (recentAverageWeight - previousAverageWeight) / previousAverageWeight;
  const averageCalories = [loggedByWeek[0].average, loggedByWeek[1].average];
  let adjustment = 0;
  let reason: WeeklyWeightSuggestion['reason'] = 'slow';

  if (profile.goal === 'lose') {
    if (relativeChange > -0.0025) adjustment = -100;
    else if (relativeChange < -0.01) { adjustment = 100; reason = 'fast'; }
  } else if (profile.goal === 'gain') {
    if (relativeChange < 0.001) adjustment = 100;
    else if (relativeChange > 0.005) { adjustment = -100; reason = 'fast'; }
  } else if (Math.abs(relativeChange) > 0.0025) {
    adjustment = relativeChange > 0 ? -100 : 100;
    reason = 'maintain-drift';
  }
  if (!adjustment) return null;
  // Never suggest eating less once an adult on a loss goal is below the healthy BMI range.
  if (adjustment < 0 && profile.goal === 'lose' && profile.heightCm &&
    recentAverageWeight / (profile.heightCm / 100) ** 2 < 18.5) return null;

  const suggestedCalories = goals.calories + adjustment;
  const remainingMacroCalories = suggestedCalories - (goals.protein * 4 + goals.fat * 9);
  if (suggestedCalories <= 0 || suggestedCalories >= 10000 || remainingMacroCalories < 0) return null;
  const suggestedGoals: Goals = {
    calories: suggestedCalories,
    protein: goals.protein,
    carbs: Math.round((remainingMacroCalories / 4) * 10) / 10,
    fat: goals.fat,
  };
  const start = dateKey(previousStart);
  const lastDay = dateKey(end);
  return {
    id: `${start}:${lastDay}`,
    start,
    end: lastDay,
    currentCalories: goals.calories,
    suggestedCalories,
    suggestedGoals,
    previousAverageWeight: Math.round(previousAverageWeight * 10) / 10,
    recentAverageWeight: Math.round(recentAverageWeight * 10) / 10,
    previousAverageCalories: Math.round(averageCalories[0]),
    recentAverageCalories: Math.round(averageCalories[1]),
    loggedDays: Math.min(loggedByWeek[0].days, loggedByWeek[1].days),
    reason,
  };
}
