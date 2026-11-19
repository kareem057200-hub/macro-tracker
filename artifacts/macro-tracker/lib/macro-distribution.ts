export type MacroDistributionEntry = {
  date: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

export type MacroDistributionTotals = Pick<MacroDistributionEntry, 'calories' | 'protein' | 'carbs' | 'fat'>;
export type MacroDistributionPeriod = number | { start: string; end: string };

function shiftLocalDateKey(key: string, days: number) {
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(year, month - 1, day, 12);
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function summarizeMacroDistribution(
  entries: readonly MacroDistributionEntry[],
  today: string,
  period: MacroDistributionPeriod = 7,
) {
  const days = typeof period === 'number'
    ? Array.from({ length: Math.max(1, Math.min(366, Math.floor(period))) }, (_, index) =>
      shiftLocalDateKey(today, index - Math.max(1, Math.min(366, Math.floor(period))) + 1))
    : getMacroDistributionDateKeys(period.start, period.end);
  const includedDays = new Set(days);
  const periodEntries = entries.filter((entry) => includedDays.has(entry.date));
  const totals = periodEntries.reduce<MacroDistributionTotals>((sum, entry) => ({
    calories: sum.calories + entry.calories,
    protein: sum.protein + entry.protein,
    carbs: sum.carbs + entry.carbs,
    fat: sum.fat + entry.fat,
  }), { calories: 0, protein: 0, carbs: 0, fat: 0 });
  const loggedDays = new Set(periodEntries.map((entry) => entry.date)).size;
  const averageDivisor = loggedDays || 1;
  const macroEnergyKcal = totals.protein * 4 + totals.carbs * 4 + totals.fat * 9;

  return {
    days,
    loggedDays,
    entryCount: periodEntries.length,
    totals,
    dailyAverages: {
      calories: totals.calories / averageDivisor,
      protein: totals.protein / averageDivisor,
      carbs: totals.carbs / averageDivisor,
      fat: totals.fat / averageDivisor,
    },
    macroEnergyKcal,
    shares: {
      protein: macroEnergyKcal ? totals.protein * 4 / macroEnergyKcal * 100 : 0,
      carbs: macroEnergyKcal ? totals.carbs * 4 / macroEnergyKcal * 100 : 0,
      fat: macroEnergyKcal ? totals.fat * 9 / macroEnergyKcal * 100 : 0,
    },
  };
}

export function getMacroDistributionDateKeys(start: string, end: string) {
  const startDate = parseDateKey(start);
  const endDate = parseDateKey(end);
  if (!startDate || !endDate || endDate < startDate) return [];
  const calendarMillis = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const count = Math.floor((calendarMillis(endDate) - calendarMillis(startDate)) / 86_400_000) + 1;
  if (count > 366) return [];
  return Array.from({ length: count }, (_, index) => shiftLocalDateKey(start, index));
}

export function getMacroDistributionRangeError(start: string, end: string, today: string) {
  const startDate = parseDateKey(start);
  const endDate = parseDateKey(end);
  const todayDate = parseDateKey(today);
  if (!startDate || !endDate) return 'invalid';
  if (endDate < startDate) return 'order';
  if (!todayDate || endDate > todayDate) return 'future';
  if (getMacroDistributionDateKeys(start, end).length === 0) return 'long';
  return null;
}

function parseDateKey(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day, 12);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return date;
}
