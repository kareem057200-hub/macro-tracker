import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { tx } from '@/lib/i18n';
import {
  localDayKey,
  normalizeWidgetSummary,
  type WidgetSummary,
} from './widget-summary-policy';

export { localDayKey, normalizeWidgetSummary } from './widget-summary-policy';
export type { WidgetSummary } from './widget-summary-policy';

export const WIDGET_SUMMARY_STORAGE_KEY = 'macro.widget-summary.v1';
export const NUTRITION_WIDGET_NAME = 'NutritionProgressWidget';
export const STEPS_WIDGET_NAME = 'DailyStepsWidget';
export const QUICK_FOOD_WIDGET_URL = 'macro-tracker://quick-food';

const defaultLabels = (): WidgetSummary['labels'] => ({
    brand: tx('ماكروز'),
    caloriesLeft: tx('سجّل وجباتك لمتابعة السعرات'),
    calorieProgress: tx('السعرات اليومية'),
    proteinProgress: tx('البروتين اليومي'),
    addMeal: tx('اضغط لإضافة وجبة'),
    stepsTitle: tx('خطوات اليوم'),
    stepsCount: tx('افتح ماكروز لتحديث خطوات اليوم'),
    stepsGoal: tx('هدف الخطوات: {0}', 8000),
    stepsMessage: getWidgetMotivation(null, 8000),
  });

const emptySummary = () => normalizeWidgetSummary(null, localDayKey(), defaultLabels());

export function getWidgetMotivation(steps: number | null, goal: number) {
  if (steps === null) return tx('افتح ماكروز لتحديث خطوات اليوم');
  const progress = steps / Math.max(1, goal);
  if (progress >= 1) return tx('أكملت هدف خطواتك، أحسنت!');
  if (progress >= 0.5) return tx('أنت في منتصف الطريق، واصل!');
  return tx('كل خطوة تقرّبك من هدفك');
}

export async function readWidgetSummary() {
  try {
    const stored = await AsyncStorage.getItem(WIDGET_SUMMARY_STORAGE_KEY);
    return normalizeWidgetSummary(
      stored ? JSON.parse(stored) as Partial<WidgetSummary> : null,
      localDayKey(),
      defaultLabels(),
    );
  } catch {
    return emptySummary();
  }
}

export async function syncWidgetSummary(input: WidgetSummary) {
  if (Platform.OS === 'web') return;
  const summary = normalizeWidgetSummary(input, localDayKey(), defaultLabels());

  await AsyncStorage.setItem(WIDGET_SUMMARY_STORAGE_KEY, JSON.stringify(summary));

  try {
    if (Platform.OS === 'ios') {
      const { updateIosWidgets } = await import('./ios-widgets');
      updateIosWidgets(summary);
    } else if (Platform.OS === 'android') {
      const { updateAndroidWidgets } = await import('./android-widgets');
      await updateAndroidWidgets(summary);
    }
  } catch (error) {
    if (__DEV__) console.warn('Home screen widgets require an installed build with native widget support.', error);
  }
}
