export type WidgetSummary = {
  dayKey: string;
  calorieGoal: number;
  caloriesLogged: number;
  proteinGoal: number;
  proteinLogged: number;
  steps: number | null;
  stepsGoal: number;
  updatedAt: number;
  labels: {
    brand: string;
    caloriesLeft: string;
    calorieProgress: string;
    proteinProgress: string;
    addMeal: string;
    stepsTitle: string;
    stepsCount: string;
    stepsGoal: string;
    stepsMessage: string;
  };
};

export function localDayKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function normalizeWidgetSummary(
  summary: Partial<WidgetSummary> | null | undefined,
  today: string,
  fallbackLabels: WidgetSummary['labels'],
): WidgetSummary {
  const safeNumber = (value: unknown, fallback: number) =>
    typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : fallback;
  const currentDay = !summary || summary.dayKey !== today;
  const dailyValue = (value: unknown) => (currentDay ? 0 : safeNumber(value, 0));
  const labels = !currentDay && summary.labels && typeof summary.labels === 'object'
    ? summary.labels
    : fallbackLabels;

  return {
    dayKey: today,
    calorieGoal: safeNumber(summary?.calorieGoal, 0),
    caloriesLogged: dailyValue(summary?.caloriesLogged),
    proteinGoal: safeNumber(summary?.proteinGoal, 0),
    proteinLogged: dailyValue(summary?.proteinLogged),
    steps: !currentDay && typeof summary?.steps === 'number' && Number.isFinite(summary.steps)
      ? Math.max(0, Math.floor(summary.steps))
      : null,
    stepsGoal: Math.max(1, safeNumber(summary?.stepsGoal, 8000)),
    updatedAt: !currentDay ? safeNumber(summary?.updatedAt, 0) : 0,
    labels: {
      brand: typeof labels.brand === 'string' ? labels.brand : fallbackLabels.brand,
      caloriesLeft: typeof labels.caloriesLeft === 'string' ? labels.caloriesLeft : fallbackLabels.caloriesLeft,
      calorieProgress: typeof labels.calorieProgress === 'string' ? labels.calorieProgress : fallbackLabels.calorieProgress,
      proteinProgress: typeof labels.proteinProgress === 'string' ? labels.proteinProgress : fallbackLabels.proteinProgress,
      addMeal: typeof labels.addMeal === 'string' ? labels.addMeal : fallbackLabels.addMeal,
      stepsTitle: typeof labels.stepsTitle === 'string' ? labels.stepsTitle : fallbackLabels.stepsTitle,
      stepsCount: typeof labels.stepsCount === 'string' ? labels.stepsCount : fallbackLabels.stepsCount,
      stepsGoal: typeof labels.stepsGoal === 'string' ? labels.stepsGoal : fallbackLabels.stepsGoal,
      stepsMessage: typeof labels.stepsMessage === 'string' ? labels.stepsMessage : fallbackLabels.stepsMessage,
    },
  };
}
