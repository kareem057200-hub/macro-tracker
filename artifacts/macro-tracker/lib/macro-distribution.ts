export type MacroDistributionEntry = {
  date: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

export type MacroDistributionTotals = Pick<MacroDistributionEntry, 'calories' | 'protein' | 'carbs' | 'fat'>;

function shiftLocalDateKey(key: string, days: number) {
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(year, month - 1, day, 12);
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function summarizeMacroDistribution(
  entries: readonly MacroDistributionEntry[],
  today: string,
) {
  const days = Array.from({ length: 7 }, (_, index) => shiftLocalDateKey(today, index - 6));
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
