type LoggingEntry = { date: string };

function shiftDateKey(dateKey: string, days: number) {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(year, month - 1, day, 12);
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function calculateFoodLoggingStreak(entries: readonly LoggingEntry[], today: string) {
  const loggedDates = new Set(entries.map((entry) => entry.date).filter((date) => date <= today));
  const loggedToday = loggedDates.has(today);
  let cursor = loggedToday ? today : shiftDateKey(today, -1);
  if (!loggedDates.has(cursor)) return { days: 0, loggedToday };

  let days = 0;
  while (loggedDates.has(cursor)) {
    days += 1;
    cursor = shiftDateKey(cursor, -1);
  }
  return { days, loggedToday };
}
