export type FlexibleCalories = { days: number[]; extraCalories: 100 | 200 | 300 };

export function getFlexibleCalorieTarget(baseCalories: number, plan: FlexibleCalories | undefined, dateKey: string) {
  if (!Number.isFinite(baseCalories) || baseCalories <= 0 || !plan) return Math.max(0, Math.round(baseCalories || 0));
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(year, month - 1, day, 12);
  if (!Number.isFinite(date.getTime()) || date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return Math.round(baseCalories);
  }
  const flexibleDays = [...new Set(plan.days)]
    .filter((value) => Number.isInteger(value) && value >= 0 && value <= 6)
    .sort((a, b) => a - b);
  if (!flexibleDays.length || flexibleDays.length > 3 || ![100, 200, 300].includes(plan.extraCalories)) {
    return Math.round(baseCalories);
  }
  const weekday = date.getDay();
  if (flexibleDays.includes(weekday)) return Math.round(baseCalories + plan.extraCalories);

  const otherDays = Array.from({ length: 7 }, (_, index) => index).filter((index) => !flexibleDays.includes(index));
  const totalReduction = plan.extraCalories * flexibleDays.length;
  const regularReduction = Math.floor(totalReduction / otherDays.length);
  const remainder = totalReduction % otherDays.length;
  const dayPosition = otherDays.indexOf(weekday);
  const reduction = regularReduction + (dayPosition >= 0 && dayPosition < remainder ? 1 : 0);
  return Math.max(0, Math.round(baseCalories - reduction));
}
