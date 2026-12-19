import React from 'react';
import {
  FlexWidget,
  TextWidget,
  registerWidgetTaskHandler,
  requestWidgetUpdate,
  type WidgetInfo,
  type WidgetTaskHandlerProps,
} from 'react-native-android-widget';
import {
  NUTRITION_WIDGET_NAME,
  QUICK_FOOD_WIDGET_URL,
  readWidgetSummary,
  STEPS_WIDGET_NAME,
  type WidgetSummary,
} from './widget-summary';

const colors = {
  background: '#171719',
  muted: '#C9C9CF',
  accent: '#FFD84D',
  track: '#37373D',
  progress: '#FFD84D',
  white: '#FFFFFF',
} as const;

function progressWidth(value: number, goal: number) {
  return Math.round(208 * Math.min(Math.max(goal > 0 ? value / goal : 0, 0), 1));
}

function NutritionAndroidWidget({ summary }: { summary: WidgetSummary }) {
  const calorieProgress = progressWidth(summary.caloriesLogged, summary.calorieGoal);
  const proteinProgress = progressWidth(summary.proteinLogged, summary.proteinGoal);

  return (
    <FlexWidget
      style={{
        flexDirection: 'column',
        alignItems: 'flex-end',
        justifyContent: 'space-around',
        width: 'match_parent',
        height: 'match_parent',
        padding: 16,
        backgroundColor: colors.background,
        borderRadius: 18,
      }}
      clickAction="OPEN_URI"
      clickActionData={{ uri: QUICK_FOOD_WIDGET_URL }}
      accessibilityLabel={summary.labels.addMeal}
    >
      <TextWidget text={summary.labels.brand} style={{ color: colors.white, fontSize: 17, fontWeight: 'bold' }} />
      <TextWidget
        text={summary.labels.caloriesLeft}
        style={{ color: colors.accent, fontSize: 16, fontWeight: 'bold' }}
      />
      <ProgressLine label={summary.labels.calorieProgress} width={calorieProgress} />
      <ProgressLine label={summary.labels.proteinProgress} width={proteinProgress} />
      <TextWidget text={summary.labels.addMeal} style={{ color: colors.muted, fontSize: 12 }} />
    </FlexWidget>
  );
}

function ProgressLine({ label, width }: { label: string; width: number }) {
  return (
    <FlexWidget style={{ flexDirection: 'column', alignItems: 'flex-end', width: 'match_parent' }}>
      <TextWidget text={label} style={{ color: colors.muted, fontSize: 11 }} />
      <FlexWidget style={{ width: 220, height: 6, backgroundColor: colors.track, borderRadius: 8 }}>
        <FlexWidget style={{ width, height: 6, backgroundColor: colors.progress, borderRadius: 8 }} />
      </FlexWidget>
    </FlexWidget>
  );
}

function StepsAndroidWidget({ summary }: { summary: WidgetSummary }) {
  const progress = summary.steps === null ? 0 : progressWidth(summary.steps, summary.stepsGoal);
  return (
    <FlexWidget
      style={{
        flexDirection: 'column',
        alignItems: 'flex-end',
        justifyContent: 'space-around',
        width: 'match_parent',
        height: 'match_parent',
        padding: 16,
        backgroundColor: colors.background,
        borderRadius: 18,
      }}
      clickAction="OPEN_APP"
      accessibilityLabel={summary.labels.stepsTitle}
    >
      <TextWidget
        text={summary.labels.stepsTitle}
        style={{ color: colors.white, fontSize: 17, fontWeight: 'bold' }}
      />
      <TextWidget
        text={summary.labels.stepsCount}
        style={{ color: colors.accent, fontSize: 24, fontWeight: 'bold' }}
      />
      <TextWidget text={summary.labels.stepsGoal} style={{ color: colors.muted, fontSize: 12 }} />
      <FlexWidget style={{ width: 220, height: 7, backgroundColor: colors.track, borderRadius: 8 }}>
        <FlexWidget style={{ width: progress, height: 7, backgroundColor: colors.progress, borderRadius: 8 }} />
      </FlexWidget>
      <TextWidget
        text={summary.labels.stepsMessage}
        style={{ color: colors.muted, fontSize: 12, textAlign: 'right' }}
        maxLines={2}
      />
    </FlexWidget>
  );
}

function renderAndroidWidget(widgetName: string, summary: WidgetSummary) {
  return widgetName === NUTRITION_WIDGET_NAME
    ? <NutritionAndroidWidget summary={summary} />
    : <StepsAndroidWidget summary={summary} />;
}

export function registerAndroidWidgetHandler() {
  registerWidgetTaskHandler(async ({ widgetInfo, renderWidget }: WidgetTaskHandlerProps) => {
    const summary = await readWidgetSummary();
    renderWidget(renderAndroidWidget(widgetInfo.widgetName, summary));
  });
}

export async function updateAndroidWidgets(summary: WidgetSummary) {
  await Promise.all([
    requestWidgetUpdate({
      widgetName: NUTRITION_WIDGET_NAME,
      renderWidget: (widgetInfo: WidgetInfo) => renderAndroidWidget(widgetInfo.widgetName, summary),
    }),
    requestWidgetUpdate({
      widgetName: STEPS_WIDGET_NAME,
      renderWidget: (widgetInfo: WidgetInfo) => renderAndroidWidget(widgetInfo.widgetName, summary),
    }),
  ]);
}
