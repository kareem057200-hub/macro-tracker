import type { BodyEntry, WeightEntry } from '../context/MacroContext.ts';

const MEASUREMENTS = [
  { key: 'waist', labelAr: 'الخصر' },
  { key: 'hips', labelAr: 'الورك' },
  { key: 'chest', labelAr: 'الصدر' },
  { key: 'arm', labelAr: 'الذراع' },
] as const;

function dayNumber(dateKey: string) {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day) return null;
  return Math.floor(date.getTime() / 86_400_000);
}

export function findStableWeightMeasurementProgress(
  weightLogs: readonly WeightEntry[],
  bodyLogs: readonly BodyEntry[],
  today: string,
) {
  const todayDay = dayNumber(today);
  if (todayDay === null) return null;
  const measurements = bodyLogs
    .map((entry) => ({ entry, day: dayNumber(entry.date) }))
    .filter((item): item is { entry: BodyEntry; day: number } => item.day !== null && item.day <= todayDay && item.day >= todayDay - 90)
    .sort((a, b) => a.day - b.day);
  const latest = measurements.at(-1);
  if (!latest) return null;
  const previous = [...measurements].reverse().find((item) => item.day <= latest.day - 7);
  if (!previous) return null;

  const improvedMeasurements = MEASUREMENTS.flatMap(({ key, labelAr }) => {
    const before = previous.entry.measurements[key];
    const after = latest.entry.measurements[key];
    return typeof before === 'number' && Number.isFinite(before)
      && typeof after === 'number' && Number.isFinite(after)
      && before - after >= 0.5
      ? [{ key, labelAr, centimeters: Math.round((before - after) * 10) / 10 }]
      : [];
  });
  if (!improvedMeasurements.length) return null;

  const pairedWeights = weightLogs
    .filter((entry) => entry.date >= previous.entry.date && entry.date <= latest.entry.date
      && Number.isFinite(entry.kilograms) && entry.kilograms > 0)
    .map((entry) => entry.kilograms);
  if (pairedWeights.length < 3) return null;
  const range = Math.max(...pairedWeights) - Math.min(...pairedWeights);
  if (range > 0.5) return null;

  return { measurements: improvedMeasurements, weighIns: pairedWeights.length };
}
