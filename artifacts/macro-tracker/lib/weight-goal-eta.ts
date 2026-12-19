export type WeightPoint = { date: string; kilograms: number };
export type WeightGoalDirection = 'lose' | 'gain' | 'maintain';

export type WeightGoalEta = {
  weeksRemaining: number;
  weeklyChangeKg: number;
  estimatedDate: string;
};

function dayNumber(dateKey: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (date.getUTCFullYear() !== Number(match[1])
    || date.getUTCMonth() !== Number(match[2]) - 1
    || date.getUTCDate() !== Number(match[3])) return null;
  return Math.floor(date.getTime() / 86_400_000);
}

function dateKeyFromDay(day: number): string {
  const date = new Date(day * 86_400_000);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
}

export function estimateWeightGoalEta(
  entries: readonly WeightPoint[],
  targetWeightKg: number | undefined,
  goal: WeightGoalDirection,
  today: string,
): WeightGoalEta | null {
  if (!Number.isFinite(targetWeightKg) || (goal !== 'lose' && goal !== 'gain')) return null;
  const todayDay = dayNumber(today);
  if (todayDay === null) return null;

  const byDate = new Map<string, { day: number; values: number[] }>();
  for (const entry of entries) {
    const day = dayNumber(entry.date);
    if (day === null || day > todayDay || !Number.isFinite(entry.kilograms) || entry.kilograms < 20 || entry.kilograms > 400) continue;
    const group = byDate.get(entry.date) ?? { day, values: [] };
    group.values.push(entry.kilograms);
    byDate.set(entry.date, group);
  }
  const points = [...byDate.entries()]
    .map(([date, group]) => ({ date, day: group.day, kilograms: group.values.reduce((a, b) => a + b, 0) / group.values.length }))
    .sort((a, b) => a.day - b.day);
  if (points.length < 3) return null;

  const first = points[0]!;
  const last = points[points.length - 1]!;
  const spanDays = last.day - first.day;
  if (spanDays < 14 || todayDay - last.day > 14) return null;

  const meanDay = points.reduce((sum, point) => sum + point.day, 0) / points.length;
  const meanWeight = points.reduce((sum, point) => sum + point.kilograms, 0) / points.length;
  const denominator = points.reduce((sum, point) => sum + (point.day - meanDay) ** 2, 0);
  if (denominator <= 0) return null;
  const dailySlope = points.reduce(
    (sum, point) => sum + (point.day - meanDay) * (point.kilograms - meanWeight),
    0,
  ) / denominator;
  const weeklyChangeKg = dailySlope * 7;
  const progressRate = goal === 'lose' ? -weeklyChangeKg : weeklyChangeKg;
  if (!Number.isFinite(progressRate) || progressRate < 0.05 || progressRate > 1.5) return null;

  const distance = goal === 'lose' ? last.kilograms - targetWeightKg! : targetWeightKg! - last.kilograms;
  if (!Number.isFinite(distance) || distance <= 0.2) return null;
  const weeksRemaining = Math.ceil(distance / progressRate);
  if (weeksRemaining < 1 || weeksRemaining > 104) return null;
  return {
    weeksRemaining,
    weeklyChangeKg: Math.round(weeklyChangeKg * 100) / 100,
    estimatedDate: dateKeyFromDay(todayDay + weeksRemaining * 7),
  };
}
