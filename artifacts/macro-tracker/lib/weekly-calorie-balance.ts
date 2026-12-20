type CalorieEntry = {
  date: string;
  calories: number;
};

export type WeeklyCalorieSummary = {
  loggedDays: number;
  averageCalories: number | null;
};

function parseLocalDate(dateKey: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return null;
  const date = new Date(`${dateKey}T12:00:00`);
  const [year, month, day] = dateKey.split('-').map(Number);
  return Number.isNaN(date.getTime())
    || date.getFullYear() !== year
    || date.getMonth() + 1 !== month
    || date.getDate() !== day
    ? null
    : date;
}

function formatLocalDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function calculateWeeklyCalorieSummary(
  entries: CalorieEntry[],
  selectedDate: string,
  today = selectedDate,
): WeeklyCalorieSummary {
  const selected = parseLocalDate(selectedDate);
  const todayDate = parseLocalDate(today);
  if (!selected || !todayDate) return { loggedDays: 0, averageCalories: null };

  const start = new Date(selected);
  start.setDate(start.getDate() - start.getDay());
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  const startKey = formatLocalDate(start);
  const endKey = formatLocalDate(end);
  const dayTotals = new Map<string, number>();

  for (const entry of entries) {
    if (
      entry.date < startKey
      || entry.date > endKey
      || entry.date > today
      || !Number.isFinite(entry.calories)
      || entry.calories < 0
    ) continue;
    dayTotals.set(entry.date, (dayTotals.get(entry.date) ?? 0) + entry.calories);
  }

  if (dayTotals.size === 0) return { loggedDays: 0, averageCalories: null };
  const total = [...dayTotals.values()].reduce((sum, value) => sum + value, 0);
  return {
    loggedDays: dayTotals.size,
    averageCalories: Math.round(total / dayTotals.size),
  };
}
