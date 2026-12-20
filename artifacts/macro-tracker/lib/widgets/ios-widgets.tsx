import { Text, VStack, ProgressView, Link } from '@expo/ui/swift-ui';
import { font, foregroundStyle } from '@expo/ui/swift-ui/modifiers';
import { Platform } from 'react-native';
import { createLiveActivity, createWidget, type LiveActivityFactory, type WidgetEnvironment } from 'expo-widgets';
import { tx } from '@/lib/i18n';
import type { WidgetSummary } from './widget-summary';

const NutritionProgressWidget = (
  props: WidgetSummary,
  _environment: WidgetEnvironment,
) => {
  'widget';
  const calorieProgress = props.calorieGoal > 0
    ? Math.min(props.caloriesLogged / props.calorieGoal, 1)
    : 0;
  const proteinProgress = props.proteinGoal > 0
    ? Math.min(props.proteinLogged / props.proteinGoal, 1)
    : 0;
  return (
    <Link destination="macro-tracker://quick-food">
      <VStack alignment="trailing" spacing={8}>
        <Text modifiers={[font({ weight: 'bold', size: 17 }), foregroundStyle('#FFFFFF')]}>
          {props.labels.brand}
        </Text>
        <Text modifiers={[font({ weight: 'semibold', size: 15 }), foregroundStyle('#FFD84D')]}>
          {props.labels.caloriesLeft}
        </Text>
        <ProgressView value={calorieProgress}>
          {props.labels.calorieProgress}
        </ProgressView>
        <ProgressView value={proteinProgress}>
          {props.labels.proteinProgress}
        </ProgressView>
        <Text modifiers={[font({ size: 12 }), foregroundStyle('#C9C9CF')]}>{props.labels.addMeal}</Text>
      </VStack>
    </Link>
  );
};

const DailyStepsWidget = (props: WidgetSummary, _environment: WidgetEnvironment) => {
  'widget';
  const progress = props.steps === null ? 0 : Math.min(props.steps / Math.max(1, props.stepsGoal), 1);
  return (
    <VStack alignment="trailing" spacing={8}>
      <Text modifiers={[font({ weight: 'bold', size: 17 }), foregroundStyle('#FFFFFF')]}>
        {props.labels.stepsTitle}
      </Text>
      <Text modifiers={[font({ weight: 'semibold', size: 22 }), foregroundStyle('#FFD84D')]}>
        {props.labels.stepsCount}
      </Text>
      <ProgressView value={progress}>{props.labels.stepsGoal}</ProgressView>
      <Text modifiers={[font({ size: 12 }), foregroundStyle('#C9C9CF')]}>
        {props.labels.stepsMessage}
      </Text>
    </VStack>
  );
};

const nutritionWidget = createWidget<WidgetSummary>('NutritionProgressWidget', NutritionProgressWidget);
const stepsWidget = createWidget<WidgetSummary>('DailyStepsWidget', DailyStepsWidget);

export type WorkoutRestActivityContent = {
  title: string;
  exerciseName: string;
  nextSetLabel: string;
  startedAt: number;
  endsAt: number;
};

const WorkoutRestActivity = (props: WorkoutRestActivityContent) => {
  'widget';
  const interval = { lower: new Date(props.startedAt), upper: new Date(props.endsAt) };
  const timer = (
    <Text
      timerInterval={interval}
      countsDown
      modifiers={[font({ weight: 'bold', size: 26 }), foregroundStyle('#FFD84D')]}
    />
  );
  const details = (
    <VStack alignment="trailing" spacing={5}>
      <Text modifiers={[font({ weight: 'bold', size: 15 }), foregroundStyle('#FFFFFF')]}>{props.title}</Text>
      <Text modifiers={[font({ weight: 'semibold', size: 13 }), foregroundStyle('#E6E6E8')]}>{props.exerciseName}</Text>
      <Text modifiers={[font({ size: 12 }), foregroundStyle('#C9C9CF')]}>{props.nextSetLabel}</Text>
      {timer}
    </VStack>
  );
  return {
    banner: details,
    bannerSmall: timer,
    compactLeading: <Text modifiers={[font({ weight: 'bold', size: 12 }), foregroundStyle('#FFD84D')]}>راحة</Text>,
    compactTrailing: timer,
    minimal: timer,
    expandedCenter: details,
    expandedLeading: <Text modifiers={[font({ weight: 'semibold', size: 12 }), foregroundStyle('#FFFFFF')]}>{props.exerciseName}</Text>,
    expandedTrailing: timer,
    expandedBottom: <Text modifiers={[font({ size: 12 }), foregroundStyle('#C9C9CF')]}>{props.nextSetLabel}</Text>,
  };
};

let workoutRestActivityFactory: LiveActivityFactory<WorkoutRestActivityContent> | null = null;

function getWorkoutRestActivityFactory() {
  if (workoutRestActivityFactory) return workoutRestActivityFactory;
  try {
    workoutRestActivityFactory = createLiveActivity('WorkoutRestTimer', WorkoutRestActivity);
    return workoutRestActivityFactory;
  } catch {
    return null;
  }
}

export async function showWorkoutRestLiveActivity(content: WorkoutRestActivityContent): Promise<boolean> {
  if (Platform.OS !== 'ios' || content.endsAt <= Date.now() || content.startedAt >= content.endsAt) return false;
  try {
    const factory = getWorkoutRestActivityFactory();
    if (!factory) return false;
    const staleDate = new Date(content.endsAt + 60_000);
    const [existing, ...duplicates] = factory.getInstances();
    if (existing) {
      await existing.update(content, staleDate);
      await Promise.all(duplicates.map((activity) => activity.end('immediate')));
    } else {
      factory.start(content, 'macro-tracker://workout-session', staleDate);
    }
    return true;
  } catch {
    return false;
  }
}

export async function endWorkoutRestLiveActivities(): Promise<void> {
  if (Platform.OS !== 'ios') return;
  try {
    const factory = getWorkoutRestActivityFactory();
    if (factory) await Promise.all(factory.getInstances().map((activity) => activity.end('immediate')));
  } catch {
    // Lock-screen presentation is optional; the in-app timer and scheduled alert remain authoritative.
  }
}

export function updateIosWidgets(summary: WidgetSummary) {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(0, 0, 0, 0);
  const nextDaySummary: WidgetSummary = {
    ...summary,
    dayKey: `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`,
    caloriesLogged: 0,
    proteinLogged: 0,
    steps: null,
    updatedAt: tomorrow.getTime(),
    labels: {
      ...summary.labels,
      caloriesLeft: summary.calorieGoal > 0
        ? tx('{0} سعرة متبقية', Math.round(summary.calorieGoal))
        : tx('سجّل وجباتك لمتابعة السعرات'),
      calorieProgress: summary.calorieGoal > 0
        ? tx('السعرات {0} / {1}', 0, Math.round(summary.calorieGoal))
        : tx('هدف السعرات غير محدد'),
      proteinProgress: summary.proteinGoal > 0
        ? tx('البروتين {0} / {1} غ', 0, Math.round(summary.proteinGoal))
        : tx('هدف البروتين غير محدد'),
      stepsCount: tx('افتح ماكروز لتحديث خطوات اليوم'),
      stepsMessage: tx('افتح ماكروز لتحديث خطوات اليوم'),
    },
  };
  nutritionWidget.updateTimeline([
    { date: new Date(), props: summary },
    { date: tomorrow, props: nextDaySummary },
  ]);
  stepsWidget.updateTimeline([
    { date: new Date(), props: summary },
    { date: tomorrow, props: nextDaySummary },
  ]);
}
