'use no memo';
import { Feather } from '@/components/SafeFeather';
import { MacroIllustration, type MacroIllustrationKind } from '@/components/MacroIllustration';
import { DevicePermissionCard } from '@/components/DevicePermissionCard';
import { router } from 'expo-router';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { Alert } from '@/lib/alert';
import * as Haptics from 'expo-haptics';
import { Card, Field, Page, SectionTitle } from '@/components/MacroUI';
import { AppText as Text } from '@/components/AppTypography';
import { FavoriteButton } from '@/components/FoodCatalogUI';
import { SubscriptionEntry } from '@/components/SubscriptionEntry';
import { MotivationBanner } from '@/components/MotivationBanner';
import { AppReviewPrompt } from '@/components/AppReviewPrompt';
import { NutritionTipPreview } from '@/components/NutritionTipPreview';
import { WeeklyChallengeCard } from '@/components/WeeklyChallengeCard';
import { GuestBanner } from '@/components/GuestBanner';
import { sumMicronutrients, todayKey, useMacro, type DiaryEntry, type DiaryNutritionValues, type MealName, type MicronutrientKey, type MicronutrientTotal } from '@/context/MacroContext';
import { useColors } from '@/hooks/useColors';
import { useThemePreference } from '@/context/ThemeContext';
import { useRamadanMode } from '@/context/RamadanModeContext';
import { foodAmountUnit } from '@/lib/foods';
import { parseDecimalInput } from '@/lib/number-input';
import { yesterdayMealOptions, type YesterdayMealOption } from '@/lib/repeat-meal-options';
import { useI18n, tx, txArray, useUiLanguage, mealLabel, uiLocale , logicalStyle} from '@/lib/i18n';
import { LanguageToggle, UpdateBanner } from '@/components/AppChrome';
import { StepActivityCard } from '@/components/StepActivity';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { QuickAddSheet } from '@/components/QuickAddSheet';
import { calculateFoodLoggingStreak } from '@/lib/logging-streak';
import { useFavorites } from '@/context/FavoritesContext';
import { normalizeFoodDisplayName } from '@/lib/food-name-alias';
import { MAX_DIARY_AMOUNT } from '@/lib/nutrition-label';
import { orderedMealNames } from '@/lib/ramadan-mode';
import { calculateWeeklyCalorieSummary } from '@/lib/weekly-calorie-balance';
import { getFlexibleCalorieTarget } from '@/lib/flexible-calorie-target';
import { FASTING_CLOCK_KEY, formatClockDuration, parseFastingClock, type FastingClock } from '@/lib/fasting-clock';
import { buildWeeklyWeightSuggestion, WEEKLY_WEIGHT_SUGGESTION_KEY } from '@/lib/weekly-weight-suggestion';
import { estimateWorkoutEnergy, localWorkoutDateKey } from '@/lib/workout-energy-estimate';
import { getLibraryExercise } from '@/lib/exercise-library';

const WEEKDAY_NAMES = txArray(['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']);
const DEFAULT_MEALS: MealName[] = ['الفطور', 'الغداء', 'العشاء', 'وجبة خفيفة'];

function sumEntries(entries: DiaryEntry[]) {
  return entries.reduce(
    (sum, entry) => ({
      calories: sum.calories + entry.calories,
      protein: sum.protein + entry.protein,
      carbs: sum.carbs + entry.carbs,
      fat: sum.fat + entry.fat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );
}

type HomeMealFoodLineProps = {
  entry: DiaryEntry;
  favorite: boolean;
  colors: ReturnType<typeof useColors>;
  onToggleFavorite: (food: DiaryEntry['food']) => void;
  onEdit: (entry: DiaryEntry) => void;
  onRemove: (entry: DiaryEntry) => void;
};

const HomeMealFoodLine = React.memo(function HomeMealFoodLine({
  entry,
  favorite,
  colors,
  onToggleFavorite,
  onEdit,
  onRemove,
}: HomeMealFoodLineProps) {
  useUiLanguage();
  return (
    <View style={logicalStyle([styles.foodLine, { borderTopColor: colors.border }])}>
      <View style={logicalStyle([styles.foodDot, { backgroundColor: colors.accent }])}>
        <Feather name="check" size={14} color={colors.accentForeground} />
      </View>
      <View style={logicalStyle(styles.foodInfo)}>
        <Text numberOfLines={1} style={logicalStyle([styles.foodTitle, { color: colors.foreground }])}>
          {entry.food.name}
        </Text>
        <Text style={logicalStyle([styles.foodMeta, { color: colors.mutedForeground }])}>
          {entry.grams} {foodAmountUnit(entry.food)} · {entry.calories} {tx(' سعرة')}
        </Text>
      </View>
      <FavoriteButton
        active={favorite}
        onPress={() => onToggleFavorite(entry.food)}
        size={28}
        testID={`favorite-diary-${entry.id}`}
      />
      <Pressable
        accessibilityRole="button"
        onPress={() => onEdit(entry)}
        hitSlop={8}
        accessibilityLabel={tx('تعديل اسم وكمية وقيم الطعام')}
        testID={`edit-entry-${entry.id}`}
        style={logicalStyle({ padding: 5 })}
      >
        <Feather name="edit-2" size={15} color={colors.secondaryForeground} />
      </Pressable>
      <Pressable
        onPress={() => onRemove(entry)}
        hitSlop={8}
        accessibilityLabel={tx('حذف {0}', entry.food.name)}
        testID={`remove-${entry.id}`}
      >
        <Feather name="x" size={17} color={colors.mutedForeground} />
      </Pressable>
    </View>
  );
});

function dateFromKey(dateKey: string) {
  return new Date(`${dateKey}T12:00:00`);
}

function keyFromDate(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function shiftDate(dateKey: string, days: number) {
  const date = dateFromKey(dateKey);
  date.setDate(date.getDate() + days);
  return keyFromDate(date);
}

function weekDates(dateKey: string) {
  const firstDay = dateFromKey(dateKey);
  firstDay.setDate(firstDay.getDate() - firstDay.getDay());
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(firstDay);
    date.setDate(firstDay.getDate() + index);
    return keyFromDate(date);
  });
}

function WeekdayCalendar({
  selectedDate,
  entries,
  onSelectDate,
}: {
  selectedDate: string;
  entries: DiaryEntry[];
  onSelectDate: (date: string) => void;
}) {
  useUiLanguage();
  const colors = useColors();
  const today = todayKey();
  const days = weekDates(selectedDate);
  const loggedDates = new Set(entries.map((entry) => entry.date));
  const monthLabel = dateFromKey(selectedDate).toLocaleDateString(uiLocale(), {
    month: 'long',
    year: 'numeric',
  });

  return (
    <Card style={logicalStyle(styles.calendarCard)}>
      <View style={logicalStyle(styles.calendarHeader)}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tx('الأسبوع السابق')}
          onPress={() => onSelectDate(shiftDate(selectedDate, -7))}
          style={logicalStyle(({ pressed }) => [styles.calendarArrow, { backgroundColor: colors.muted, opacity: pressed ? 0.65 : 1 }])}
          testID="previous-week"
        >
          <Feather name="chevron-right" size={17} color={colors.foreground} />
        </Pressable>
        <View style={logicalStyle(styles.calendarHeading)}>
          <Text style={logicalStyle([styles.calendarMonth, { color: colors.foreground }])}>{monthLabel}</Text>
          <Text style={logicalStyle([styles.calendarHint, { color: colors.mutedForeground }])}>{tx('اختر يومًا لعرض وتعديل سجله')}</Text>
        </View>
        <View style={logicalStyle(styles.calendarHeaderActions)}>
          {selectedDate !== today ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tx('العودة إلى اليوم')}
              onPress={() => onSelectDate(today)}
              style={logicalStyle(styles.todayShortcut)}
              testID="jump-to-today"
            >
              <Text style={logicalStyle([styles.todayShortcutText, { color: colors.primary }])}>{tx('اليوم')}</Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tx('الأسبوع التالي')}
            onPress={() => onSelectDate(shiftDate(selectedDate, 7))}
            style={logicalStyle(({ pressed }) => [styles.calendarArrow, { backgroundColor: colors.muted, opacity: pressed ? 0.65 : 1 }])}
            testID="next-week"
          >
            <Feather name="chevron-left" size={17} color={colors.foreground} />
          </Pressable>
        </View>
      </View>

      <View style={logicalStyle(styles.weekRow)}>
        {days.map((dateKey) => {
          const date = dateFromKey(dateKey);
          const isSelected = dateKey === selectedDate;
          const isToday = dateKey === today;
          const hasEntries = loggedDates.has(dateKey);
          const label = date.toLocaleDateString(uiLocale(), {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          });
          return (
            <Pressable
              key={dateKey}
              accessibilityRole="button"
              accessibilityLabel={`${label}${isSelected ? tx('، محدد') : ''}`}
              accessibilityState={{ selected: isSelected }}
              onPress={() => onSelectDate(dateKey)}
              style={logicalStyle(({ pressed }) => [styles.dayButton, pressed && styles.dayPressed])}
              testID={`select-day-${dateKey}`}
            >
              <Text
                numberOfLines={1}
                style={logicalStyle([
                  styles.dayName,
                  { color: isSelected || isToday ? colors.primary : colors.mutedForeground },
                  isSelected && styles.dayNameSelected,
                ])}
              >
                {WEEKDAY_NAMES[date.getDay()]}
              </Text>
              <View
                style={logicalStyle([
                  styles.dayCircle,
                  {
                    backgroundColor: isSelected ? colors.primary : colors.card,
                    borderColor: isSelected ? colors.primary : hasEntries ? colors.primary : colors.border,
                  },
                  hasEntries && !isSelected && styles.dayCircleLogged,
                ])}
              >
                <Text style={logicalStyle([styles.dayNumber, { color: isSelected ? colors.primaryForeground : colors.foreground }])}>
                  {date.getDate()}
                </Text>
              </View>
              <View
                style={logicalStyle([
                  styles.dayIndicator,
                  { backgroundColor: hasEntries ? (isSelected ? colors.primaryForeground : colors.primary) : 'transparent' },
                ])}
              />
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

function QuickTile({
  icon,
  label,
  sub,
  onPress,
  testID,
  strong = false,
  wide = false,
}: {
  icon: React.ComponentProps<typeof Feather>['name'];
  label: string;
  sub?: string;
  onPress: () => void;
  testID: string;
  strong?: boolean;
  wide?: boolean;
}) {
  useUiLanguage();
  const colors = useColors();
  const fg = strong ? colors.primaryForeground : colors.foreground;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      testID={testID}
      style={logicalStyle(({ pressed }) => [
        styles.quickTile,
        wide && styles.quickTileWide,
        {
          backgroundColor: strong ? colors.primary : colors.card,
          borderColor: strong ? colors.primary : colors.border,
          opacity: pressed ? 0.82 : 1,
        },
      ])}
    >
      <View style={logicalStyle(styles.quickWideContent)}>
        <View style={logicalStyle([styles.quickIcon, { backgroundColor: strong ? 'rgba(255,255,255,0.18)' : colors.secondary }])}>
          <Feather name={icon} size={18} color={strong ? colors.primaryForeground : colors.secondaryForeground} />
        </View>
        <View style={logicalStyle(styles.quickWideCopy)}>
          <Text numberOfLines={1} style={logicalStyle([styles.quickLabel, { color: fg }])}>{label}</Text>
          {sub ? <Text numberOfLines={1} style={logicalStyle([styles.quickSub, { color: strong ? colors.primaryForeground : colors.mutedForeground }])}>{sub}</Text> : null}
        </View>
      </View>
      {wide ? <Feather name="arrow-left" size={18} color={fg} /> : null}
    </Pressable>
  );
}

type MacroRow = { key: MacroIllustrationKind; label: string; value: number; goal: number; tint: string };
type DiaryNutritionKey = keyof DiaryNutritionValues;
type DiaryNutritionDraft = Record<DiaryNutritionKey, string>;
type DiaryNutritionBaseline = { amount: number; values: DiaryNutritionValues };

const DIARY_NUTRITION_KEYS: DiaryNutritionKey[] = ['calories', 'protein', 'carbs', 'fat'];

function nutritionToDraft(values: DiaryNutritionValues): DiaryNutritionDraft {
  return {
    calories: String(values.calories),
    protein: String(values.protein),
    carbs: String(values.carbs),
    fat: String(values.fat),
  };
}

function scaleNutritionDraft(values: DiaryNutritionValues, ratio: number): DiaryNutritionDraft {
  return {
    calories: String(Math.max(0, Math.round(values.calories * ratio))),
    protein: String(Math.max(0, Math.round(values.protein * ratio * 10) / 10)),
    carbs: String(Math.max(0, Math.round(values.carbs * ratio * 10) / 10)),
    fat: String(Math.max(0, Math.round(values.fat * ratio * 10) / 10)),
  };
}

function NutritionPager({
  entries,
  ready,
  macroRows,
  calories,
  calorieGoal,
  remainingCalories,
  overCalories,
  weeklyCaloriesAverage,
  weeklyDaysLogged,
  showVitaminsAndMinerals,
  onEditGoals,
  compact = false,
}: {
  entries: DiaryEntry[];
  ready: boolean;
  macroRows: MacroRow[];
  calories: number;
  calorieGoal: number;
  remainingCalories: number;
  overCalories: number;
  weeklyCaloriesAverage: number | null;
  weeklyDaysLogged: number;
  showVitaminsAndMinerals: boolean;
  onEditGoals: () => void;
  compact?: boolean;
}) {
  useUiLanguage();
  const colors = useColors();
  const scrollRef = useRef<ScrollView | null>(null);
  const [pageWidth, setPageWidth] = useState(0);
  const [activePage, setActivePage] = useState(0);
  const [expandedNutrientsOverride, setExpandedNutrientsOverride] = useState<boolean | null>(null);
  const [showNutrientInfo, setShowNutrientInfo] = useState(false);
  const expandedNutrients = expandedNutrientsOverride ?? (ready && showVitaminsAndMinerals);
  const calorieProgress = Math.min(calories / Math.max(calorieGoal, 1), 1);
  const mildlyOver = overCalories > 0 && overCalories <= Math.max(150, calorieGoal * 0.1);
  const overColor = mildlyOver ? colors.secondaryForeground : colors.destructive;
  const totals = sumMicronutrients(entries);
  const rows: Array<{
    key: MicronutrientKey;
    label: string;
    unit: string;
    total: MicronutrientTotal;
    tint: string;
    dailyValue?: number;
  }> = [
    { key: 'fiber', label: tx('الألياف الغذائية'), unit: tx('غ'), total: totals.fiber, tint: colors.protein, dailyValue: 28 },
    { key: 'sugar', label: tx('السكريات الكلية'), unit: tx('غ'), total: totals.sugar, tint: colors.fat },
    { key: 'sodium', label: tx('الصوديوم'), unit: tx('ملغ'), total: totals.sodium, tint: colors.mutedForeground, dailyValue: 2300 },
    { key: 'iron', label: tx('الحديد'), unit: tx('ملغ'), total: totals.iron, tint: colors.fat, dailyValue: 18 },
  ];
  const extraRows = [
    { key: 'potassium', label: tx('البوتاسيوم'), unit: tx('ملغ'), total: totals.potassium, tint: colors.carbs, dailyValue: 4700 },
    { key: 'vitaminB12', label: tx('فيتامين ب12'), unit: tx('ميكروغرام'), total: totals.vitaminB12, tint: colors.primary, dailyValue: 2.4 },
    { key: 'calcium', label: tx('الكالسيوم'), unit: tx('ملغ'), total: totals.calcium, tint: colors.protein, dailyValue: 1300 },
    { key: 'vitaminD', label: tx('فيتامين د'), unit: tx('ميكروغرام'), total: totals.vitaminD, tint: colors.carbs, dailyValue: 20 },
  ] satisfies typeof rows;
  const pageLabels = [tx('عرض صفحة الماكروز {0} من {1}', 1, 2), tx('عرض صفحة المغذيات الإضافية {0} من {1}', 2, 2)];

  const goToPage = (page: number) => {
    const nextPage = Math.max(0, Math.min(page, 1));
    setActivePage(nextPage);
    if (pageWidth > 0) {
      scrollRef.current?.scrollTo({ x: pageWidth * nextPage, y: 0, animated: true });
    }
  };

  const handlePageChange = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!pageWidth) return;
    const nextPage = Math.round(event.nativeEvent.contentOffset.x / pageWidth);
    setActivePage(Math.max(0, Math.min(nextPage, 1)));
  };

  return (
    <Card style={logicalStyle({ gap: compact ? 8 : 11, paddingVertical: compact ? 12 : 16 })}>
      <View style={logicalStyle({ flexDirection: 'row-reverse', alignItems: 'center', gap: 10 })}>
        <View style={logicalStyle({ width: compact ? 32 : 36, height: compact ? 32 : 36, borderRadius: 13, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' })}>
          <Feather name="activity" size={compact ? 15 : 16} color={colors.accentForeground} />
        </View>
        <Text numberOfLines={1} style={logicalStyle({ flex: 1, color: colors.foreground, fontSize: 15, fontWeight: '800', textAlign: 'right' })}>
          {activePage === 0 ? tx('الماكروز') : tx('المغذيات الإضافية')}
        </Text>
        {activePage === 1 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tx('معلومات القيم المرجعية')}
            accessibilityState={{ expanded: showNutrientInfo }}
            onPress={() => setShowNutrientInfo((value) => !value)}
            hitSlop={8}
            testID="nutrient-reference-info"
            style={({ pressed }) => ({ padding: 5, opacity: pressed ? 0.65 : 1 })}
          >
            <Feather name="info" size={17} color={colors.mutedForeground} />
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tx('تعديل الأهداف')}
          onPress={onEditGoals}
          testID="edit-goals-shortcut"
          style={logicalStyle(({ pressed }) => ({
            flexDirection: 'row-reverse',
            alignItems: 'center',
            gap: 5,
            paddingHorizontal: 9,
            paddingVertical: 7,
            borderRadius: 12,
            backgroundColor: colors.secondary,
            opacity: pressed ? 0.7 : 1,
          }))}
        >
          <Feather name="edit-2" size={13} color={colors.secondaryForeground} />
          <Text style={logicalStyle({ color: colors.secondaryForeground, fontSize: 11, fontWeight: '800' })}>{tx('تعديل الأهداف')}</Text>
        </Pressable>
      </View>
      <View
        onLayout={(event) => setPageWidth(event.nativeEvent.layout.width)}
        style={logicalStyle({ overflow: 'hidden' })}
      >
        {pageWidth > 0 ? (
          <ScrollView
            ref={scrollRef}
            horizontal
            pagingEnabled
            nestedScrollEnabled
            directionalLockEnabled
            decelerationRate="fast"
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={handlePageChange}
            style={{ width: '100%', direction: 'ltr' }}
            contentContainerStyle={{ flexDirection: 'row' }}
            testID="nutrition-pages"
          >
            <View style={logicalStyle({ width: pageWidth, paddingHorizontal: 1, justifyContent: 'center' })}>
              <View style={logicalStyle({ gap: 7 })}>
                {macroRows.map((row) => {
                  const progress = Math.min(row.value / Math.max(row.goal, 1), 1);
                  return (
                    <View
                      key={row.key}
                      style={logicalStyle({
                        minHeight: compact ? 38 : 42,
                        borderRadius: 12,
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        backgroundColor: colors.secondary,
                        gap: 4,
                      })}
                    >
                      <View style={logicalStyle({ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 8 })}>
                        <View style={logicalStyle({ flexDirection: 'row-reverse', alignItems: 'center', gap: 7 })}>
                          <View style={logicalStyle({ width: 25, height: 25, borderRadius: 8, backgroundColor: colors.background, borderWidth: 1, borderColor: row.tint, alignItems: 'center', justifyContent: 'center' })}>
                            <MacroIllustration kind={row.key} color={row.tint} outline={colors.secondaryForeground} size={21} />
                          </View>
                          <Text numberOfLines={1} style={logicalStyle({ color: colors.foreground, fontSize: 12, fontWeight: '700', textAlign: 'right' })}>
                            {row.label}
                          </Text>
                        </View>
                        <Text numberOfLines={1} style={logicalStyle({ color: colors.secondaryForeground, fontSize: 12, fontWeight: '800', textAlign: 'left' })}>
                          {ready ? `${Math.round(row.value).toLocaleString(uiLocale())} / ${row.goal.toLocaleString(uiLocale())} ${tx('غ')}` : '—'}
                        </Text>
                      </View>
                      <View style={logicalStyle({ height: 6, borderRadius: 4, backgroundColor: colors.muted, overflow: 'hidden', flexDirection: 'row-reverse' })}>
                        <View style={logicalStyle({ width: `${progress * 100}%`, height: 6, borderRadius: 4, backgroundColor: row.tint })} />
                      </View>
                    </View>
                  );
                })}
              </View>
              <View style={logicalStyle([styles.calorieSummary, { backgroundColor: colors.background, borderColor: colors.border }])}>
                <View style={logicalStyle(styles.calorieSummaryMetrics)}>
                  <View style={logicalStyle(styles.calorieMetric)}>
                    <Text style={logicalStyle({ color: colors.mutedForeground, fontSize: 11, fontWeight: '700', textAlign: 'right' })}>
                      {tx('السعرات المستهلكة')}
                    </Text>
                    <Text style={logicalStyle({ color: colors.foreground, fontSize: 19, fontWeight: '800', fontVariant: ['tabular-nums'], textAlign: 'right' })}>
                      {ready ? calories.toLocaleString(uiLocale()) : '—'} <Text style={logicalStyle({ color: colors.mutedForeground, fontSize: 11, fontWeight: '700' })}>{tx('سعرة')}</Text>
                    </Text>
                  </View>
                  <View style={logicalStyle([styles.calorieSummaryDivider, { backgroundColor: colors.border }])} />
                  <View style={logicalStyle(styles.calorieMetric)}>
                    <Text style={logicalStyle({ color: colors.mutedForeground, fontSize: 11, fontWeight: '700', textAlign: 'right' })}>
                      {tx('السعرات المتبقية')}
                    </Text>
                    <Text style={logicalStyle({ color: overCalories > 0 ? overColor : colors.primary, fontSize: 19, fontWeight: '800', fontVariant: ['tabular-nums'], textAlign: 'right' })}>
                      {ready ? remainingCalories.toLocaleString(uiLocale()) : '—'} <Text style={logicalStyle({ color: colors.mutedForeground, fontSize: 11, fontWeight: '700' })}>{tx('سعرة')}</Text>
                    </Text>
                  </View>
                </View>
                <View style={logicalStyle([styles.calorieSummaryTrack, { backgroundColor: colors.muted }])}>
                  <View style={logicalStyle([
                    styles.calorieSummaryProgress,
                    { width: `${calorieProgress * 100}%`, backgroundColor: overCalories > 0 ? overColor : colors.primary },
                  ])} />
                </View>
                {ready ? (
                  <Text style={logicalStyle({
                    color: overCalories > 0 && !mildlyOver ? colors.destructive : colors.mutedForeground,
                    fontSize: 10,
                    textAlign: 'right',
                  })}>
                    {overCalories > 0
                      ? mildlyOver
                        ? tx('عادي اليوم تزيد شوي؛ التوازن الحقيقي يبان بالأسبوع.')
                        : tx('تجاوزت الهدف بـ {0} سعرة', overCalories.toLocaleString(uiLocale()))
                      : tx('باقٍ للوصول إلى الهدف')}
                  </Text>
                ) : null}
                {ready && mildlyOver && weeklyCaloriesAverage !== null ? (
                  <Text style={logicalStyle({ color: colors.mutedForeground, fontSize: 10, textAlign: 'right' })}>
                    {tx('متوسط الأسبوع {0} سعرة على {1} أيام مسجلة.', weeklyCaloriesAverage.toLocaleString(uiLocale()), weeklyDaysLogged)}
                  </Text>
                ) : null}
              </View>
            </View>
            <View style={logicalStyle({ width: pageWidth, gap: 9 })}>
              {showNutrientInfo ? (
                <View style={logicalStyle({ paddingHorizontal: 10, paddingVertical: 8, borderRadius: 12, backgroundColor: colors.background })}>
                  <Text style={logicalStyle({ color: colors.mutedForeground, fontSize: 10.5, lineHeight: 15, textAlign: 'right' })}>
                    {tx('القيم المرجعية العامة للبالغين مستندة إلى FDA وليست توصية شخصية. السكريات الكلية لا تملك هدفًا موحدًا في هذه البطاقة.')}
                  </Text>
                </View>
              ) : null}
              {ready && entries.length === 0 ? (
                <Text
                  testID="nutrient-empty-message"
                  style={logicalStyle({ color: colors.mutedForeground, fontSize: 11, textAlign: 'right' })}
                >
                  {tx('سجّل وجبتك لتظهر التفاصيل هنا')}
                </Text>
              ) : null}
              <View style={logicalStyle({ flexDirection: 'row-reverse', flexWrap: 'wrap', justifyContent: 'space-between', gap: 7 })}>
              {(expandedNutrients ? [...rows, ...extraRows] : rows).map(({ key, label, unit, total: nutrient, tint, dailyValue }) => {
                const hasData = ready && entries.length > 0 && nutrient.knownEntries > 0 && nutrient.value !== null;
                const isPartial = hasData && !nutrient.complete;
                const value = !hasData
                  ? '—'
                  : `${nutrient.value!.toLocaleString(uiLocale(), { maximumFractionDigits: 1 })} ${unit}`;
                const showReference = hasData && typeof dailyValue === 'number' && dailyValue > 0;
                const progress = showReference ? Math.min(nutrient.value! / dailyValue!, 1) : 0;
                return (
                  <View
                    key={key}
                    style={logicalStyle({
                      width: '48%',
                      minHeight: 68,
                      borderRadius: 14,
                      paddingHorizontal: 10,
                      paddingVertical: 9,
                      backgroundColor: colors.secondary,
                      justifyContent: 'space-between',
                      gap: 7,
                    })}
                  >
                    <View style={logicalStyle({ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 5 })}>
                      <Text numberOfLines={1} style={logicalStyle({ flex: 1, color: colors.foreground, fontSize: 11, fontWeight: '700', textAlign: 'right' })}>
                        {label}
                      </Text>
                      <Text style={logicalStyle({ color: hasData ? colors.secondaryForeground : colors.mutedForeground, fontSize: 12, fontWeight: '800', textAlign: 'left' })}>
                        {value}
                      </Text>
                    </View>
                    {isPartial ? (
                      <Text style={logicalStyle({ color: colors.mutedForeground, fontSize: 9.5, textAlign: 'right' })}>
                        {tx('من {0}/{1} منتجات', nutrient.knownEntries, nutrient.totalEntries)}
                      </Text>
                    ) : null}
                    <View style={logicalStyle({ height: 3, borderRadius: 3, backgroundColor: colors.muted, overflow: 'hidden', flexDirection: 'row-reverse' })}>
                      <View style={logicalStyle({ width: `${progress * 100}%`, height: 3, borderRadius: 3, backgroundColor: tint })} />
                    </View>
                  </View>
                );
              })}
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: expandedNutrients }}
                onPress={() => setExpandedNutrientsOverride(!expandedNutrients)}
                testID="toggle-more-nutrients"
                style={logicalStyle({ alignSelf: 'center', minHeight: 30, justifyContent: 'center', paddingHorizontal: 10 })}
              >
                <Text style={logicalStyle({ color: colors.primary, fontSize: 11, fontWeight: '700' })}>
                  {expandedNutrients ? tx('عرض أقل') : tx('عرض المزيد')}
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        ) : null}
      </View>
      <View style={logicalStyle({ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 7 })}>
        {pageLabels.map((label, index) => {
          const selected = activePage === index;
          return (
            <Pressable
              key={label}
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityState={{ selected }}
              onPress={() => goToPage(index)}
              testID={`nutrition-page-indicator-${index}`}
              hitSlop={8}
              style={logicalStyle({ paddingVertical: 5, paddingHorizontal: 2 })}
            >
              <View style={logicalStyle({
                width: selected ? 20 : 7,
                height: 7,
                borderRadius: 4,
                backgroundColor: selected ? colors.primary : colors.muted,
              })} />
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

export default function TodayScreen() {
  useUiLanguage();
  const colors = useColors();
  const { width: windowWidth } = useWindowDimensions();
  const { enabled: ramadanMode } = useRamadanMode();
  const { isFavorite, toggleFavorite } = useFavorites();
  const { dashboardLayout } = useThemePreference();
  const { t } = useI18n();
  const {
    entries,
    goals,
    personalProfile,
    weightLogs,
    workoutSessions,
    activeWorkout,
    updateGoals,
    ready,
    addFoods,
    removeEntry,
    updateEntryAmount,
    mealCountGoal,
    selectedDiaryDate,
    setSelectedDiaryDate,
    waterLogs,
    waterGoal,
    addWater,
  } = useMacro();
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [entryNameDraft, setEntryNameDraft] = useState('');
  const [entryAmountDraft, setEntryAmountDraft] = useState('');
  const [entryNutritionDraft, setEntryNutritionDraft] = useState<DiaryNutritionDraft>({
    calories: '',
    protein: '',
    carbs: '',
    fat: '',
  });
  const [entryAmountError, setEntryAmountError] = useState('');
  const [repeatUndoIds, setRepeatUndoIds] = useState<string[]>([]);
  const [repeatUndoMeal, setRepeatUndoMeal] = useState('');
  const [fastingClock, setFastingClock] = useState<FastingClock | null>(null);
  const [fastingNow, setFastingNow] = useState(Date.now());
  const [dismissedWeightSuggestionId, setDismissedWeightSuggestionId] = useState('');
  const [weightSuggestionReady, setWeightSuggestionReady] = useState(false);
  const [workoutNow, setWorkoutNow] = useState(Date.now());
  const insets = useSafeAreaInsets();
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const entryNameDraftRef = useRef('');
  const entryAmountDraftRef = useRef('');
  const entryNutritionDraftRef = useRef<DiaryNutritionDraft>({
    calories: '',
    protein: '',
    carbs: '',
    fat: '',
  });
  const entryNutritionBaselineRef = useRef<DiaryNutritionBaseline | null>(null);
  const repeatUndoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (repeatUndoTimer.current) clearTimeout(repeatUndoTimer.current);
  }, []);
  useFocusEffect(useCallback(() => {
    let active = true;
    setFastingNow(Date.now());
    setWeightSuggestionReady(false);
    void AsyncStorage.getItem(WEEKLY_WEIGHT_SUGGESTION_KEY)
      .then((value) => {
        if (active) {
          setDismissedWeightSuggestionId(value ?? '');
          setWeightSuggestionReady(true);
        }
      })
      .catch(() => {
        if (active) {
          setDismissedWeightSuggestionId('');
          setWeightSuggestionReady(true);
        }
      });
    void AsyncStorage.getItem(FASTING_CLOCK_KEY).then((saved) => {
      if (!active) return;
      const parsed = parseFastingClock(saved);
      setFastingClock(parsed);
      if (saved && !parsed) void AsyncStorage.removeItem(FASTING_CLOCK_KEY);
    }).catch(() => {
      if (active) setFastingClock(null);
    });
    return () => { active = false; };
  }, []));
  useEffect(() => {
    if (!fastingClock || fastingClock.finishedAt || fastingNow >= fastingClock.endsAt) return undefined;
    const timer = setInterval(() => setFastingNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [fastingClock, fastingNow]);
  useEffect(() => {
    if (!activeWorkout) return undefined;
    setWorkoutNow(Date.now());
    const timer = setInterval(() => setWorkoutNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, [activeWorkout]);
  const selectedEntries = useMemo(
    () => entries.filter((entry) => entry.date === selectedDiaryDate),
    [entries, selectedDiaryDate],
  );
  const weeklyCalorieSummary = useMemo(
    () => calculateWeeklyCalorieSummary(entries, selectedDiaryDate, todayKey()),
    [entries, selectedDiaryDate],
  );
  const loggingStreak = useMemo(() => calculateFoodLoggingStreak(entries, todayKey()), [entries]);
  const total = useMemo(() => sumEntries(selectedEntries), [selectedEntries]);
  const weeklyWeightSuggestion = useMemo(
    () => buildWeeklyWeightSuggestion({
      today: todayKey(),
      profile: personalProfile ? { age: personalProfile.age, goal: personalProfile.goal } : null,
      goals,
      weightLogs,
      entries,
    }),
    [entries, goals, personalProfile, weightLogs],
  );
  const workoutEnergyEstimate = useMemo(() => {
    const latestWeight = [...weightLogs]
      .filter((log) => log.date <= selectedDiaryDate)
      .sort((left, right) => right.date.localeCompare(left.date))[0]?.kilograms
      ?? personalProfile?.currentWeightKg
      ?? null;
    const sessionsForDay = workoutSessions.filter((session) =>
      localWorkoutDateKey(session.completedAt ?? session.startedAt) === selectedDiaryDate,
    );
    const activeSessionForDay = activeWorkout &&
      localWorkoutDateKey(activeWorkout.startedAt) === selectedDiaryDate
      ? [activeWorkout]
      : [];
    const estimates = [...sessionsForDay, ...activeSessionForDay]
      .map((session) => ({
        ...session,
        exercises: session.exercises.map((exercise) => ({
          ...exercise,
          category: getLibraryExercise(exercise.libraryId)?.category,
        })),
      }))
      .map((session) => estimateWorkoutEnergy(session, latestWeight, workoutNow))
      .filter((estimate): estimate is NonNullable<typeof estimate> => estimate !== null);
    if (!estimates.length) return null;
    return estimates.reduce((total, estimate) => ({
      calories: total.calories + estimate.calories,
      durationMinutes: total.durationMinutes + estimate.durationMinutes,
      completedSets: total.completedSets + estimate.completedSets,
      repetitions: total.repetitions + estimate.repetitions,
      volumeKg: total.volumeKg + estimate.volumeKg,
    }), { calories: 0, durationMinutes: 0, completedSets: 0, repetitions: 0, volumeKg: 0 });
  }, [activeWorkout, personalProfile?.currentWeightKg, selectedDiaryDate, weightLogs, workoutNow, workoutSessions]);
  const resolveWeightSuggestion = (accept: boolean) => {
    if (!weeklyWeightSuggestion) return;
    if (accept) updateGoals(weeklyWeightSuggestion.suggestedGoals);
    setDismissedWeightSuggestionId(weeklyWeightSuggestion.id);
    void AsyncStorage.setItem(WEEKLY_WEIGHT_SUGGESTION_KEY, weeklyWeightSuggestion.id).catch(() => {});
  };
  const calorieGoal = getFlexibleCalorieTarget(goals.calories, personalProfile?.flexibleCalories, selectedDiaryDate);
  const remaining = Math.max(calorieGoal - total.calories, 0);
  const over = Math.max(total.calories - calorieGoal, 0);
  const mildlyOver = over > 0 && over <= Math.max(150, calorieGoal * 0.1);
  const overColor = mildlyOver ? colors.secondaryForeground : colors.destructive;
  const loggedMeals = new Set(selectedEntries.map((entry) => entry.meal.trim()).filter(Boolean)).size;
  const remainingMeals = Math.max(mealCountGoal - loggedMeals, 0);
  const customMeals = useMemo(
    () => [...new Set(selectedEntries.map((entry) => entry.meal))]
      .filter((meal) => !DEFAULT_MEALS.includes(meal)),
    [selectedEntries],
  );
  const defaultMealOrder = useMemo(() => orderedMealNames(ramadanMode) as MealName[], [ramadanMode]);
  const meals = useMemo(() => [...defaultMealOrder, ...customMeals], [customMeals, defaultMealOrder]);
  const mealEntriesByName = useMemo(() => {
    const grouped = new Map<MealName, DiaryEntry[]>();
    for (const entry of selectedEntries) {
      const group = grouped.get(entry.meal) ?? [];
      group.push(entry);
      grouped.set(entry.meal, group);
    }
    return grouped;
  }, [selectedEntries]);
  const isToday = selectedDiaryDate === todayKey();
  const isDesktopDashboard = Platform.OS === 'web' && windowWidth >= 960;
  const isFuture = selectedDiaryDate > todayKey();
  const repeatOptions = useMemo(
    () => isToday ? yesterdayMealOptions(entries, selectedDiaryDate) : [],
    [entries, isToday, selectedDiaryDate],
  );
  const calorieGoalAchieved = ready
    && isToday
    && calorieGoal > 0
    && total.calories >= calorieGoal * 0.97
    && total.calories <= calorieGoal * 1.03;
  const fastingActive = !!fastingClock && !fastingClock.finishedAt && fastingNow < fastingClock.endsAt;
  const dateLabel = dateFromKey(selectedDiaryDate).toLocaleDateString(uiLocale(), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const water = waterLogs[selectedDiaryDate] ?? 0;
  const progress = Math.min(total.calories / Math.max(calorieGoal, 1), 1);
  const macroRows: MacroRow[] = useMemo(() => [
    { key: 'protein', label: tx('بروتين'), value: total.protein, goal: goals.protein, tint: colors.protein },
    { key: 'carbs', label: tx('كارب'), value: total.carbs, goal: goals.carbs, tint: colors.carbs },
    { key: 'fat', label: tx('دهون'), value: total.fat, goal: goals.fat, tint: colors.fat },
  ], [colors.carbs, colors.fat, colors.protein, goals.carbs, goals.fat, goals.protein, total.carbs, total.fat, total.protein]);

  const askRemove = useCallback((entry: DiaryEntry) => {
      if (Platform.OS === 'web') {
        if (window.confirm(tx('حذف {0} من سجل هذا اليوم؟', entry.food.name))) removeEntry(entry.id);
        return;
      }
      Alert.alert(tx('حذف الصنف؟'), tx('سيتم حذف {0} من سجل هذا اليوم.', entry.food.name), [
        { text: tx('إلغاء'), style: 'cancel' },
        { text: tx('حذف'), style: 'destructive', onPress: () => removeEntry(entry.id) },
      ]);
    }, [removeEntry]);

  const startAmountEdit = useCallback((entry: DiaryEntry) => {
    const values: DiaryNutritionValues = {
      calories: entry.calories,
      protein: entry.protein,
      carbs: entry.carbs,
      fat: entry.fat,
    };
    const nutritionDraft = nutritionToDraft(values);
    entryNameDraftRef.current = entry.food.name;
    entryAmountDraftRef.current = String(entry.grams);
    entryNutritionDraftRef.current = nutritionDraft;
    entryNutritionBaselineRef.current = { amount: entry.grams, values };
    setEditingEntryId(entry.id);
    setEntryNameDraft(entryNameDraftRef.current);
    setEntryAmountDraft(entryAmountDraftRef.current);
    setEntryNutritionDraft(nutritionDraft);
    setEntryAmountError('');
  }, []);
  const toggleMealFavorite = useCallback(
    (food: DiaryEntry['food']) => toggleFavorite(food),
    [toggleFavorite],
  );
  const repeatYesterdayMeal = useCallback((option: YesterdayMealOption) => {
    const ids = addFoods(
      option.entries.map(({ food, grams }) => ({ food, grams })),
      option.meal as MealName,
      todayKey(),
      { saveAsCustom: false },
    );
    if (ids.length === 0) return;
    setSelectedDiaryDate(todayKey());
    setRepeatUndoIds(ids);
    setRepeatUndoMeal(option.meal);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    if (repeatUndoTimer.current) clearTimeout(repeatUndoTimer.current);
    repeatUndoTimer.current = setTimeout(() => {
      setRepeatUndoIds([]);
      setRepeatUndoMeal('');
      repeatUndoTimer.current = null;
    }, 4000);
  }, [addFoods, setSelectedDiaryDate]);
  const undoRepeatedMeal = useCallback(() => {
    if (!repeatUndoIds.length) return;
    if (repeatUndoTimer.current) clearTimeout(repeatUndoTimer.current);
    for (const id of repeatUndoIds) removeEntry(id);
    setRepeatUndoIds([]);
    setRepeatUndoMeal('');
    repeatUndoTimer.current = null;
  }, [removeEntry, repeatUndoIds]);

  const changeEntryAmountDraft = (value: string) => {
    entryAmountDraftRef.current = value;
    setEntryAmountDraft(value);
    setEntryAmountError('');

    const amount = parseDecimalInput(value);
    const baseline = entryNutritionBaselineRef.current;
    if (amount === null || amount <= 0 || amount > 100000 || !baseline || baseline.amount <= 0) return;

    const nextNutritionDraft = scaleNutritionDraft(baseline.values, amount / baseline.amount);
    entryNutritionDraftRef.current = nextNutritionDraft;
    setEntryNutritionDraft(nextNutritionDraft);
  };

  const changeEntryNameDraft = (value: string) => {
    entryNameDraftRef.current = value;
    setEntryNameDraft(value);
    setEntryAmountError('');
  };

  const changeEntryNutritionDraft = (key: DiaryNutritionKey, value: string) => {
    const nextDraft = { ...entryNutritionDraftRef.current, [key]: value };
    entryNutritionDraftRef.current = nextDraft;
    setEntryNutritionDraft(nextDraft);
    setEntryAmountError('');

    const amount = parseDecimalInput(entryAmountDraftRef.current);
    const baseline = entryNutritionBaselineRef.current;
    if (amount === null || amount <= 0 || !baseline || baseline.amount <= 0) return;

    const amountScaledDraft = scaleNutritionDraft(baseline.values, amount / baseline.amount);
    const nextValues = Object.fromEntries(
      DIARY_NUTRITION_KEYS.map((nutritionKey) => {
        const parsed = parseDecimalInput(nextDraft[nutritionKey]);
        const fallback = parseDecimalInput(amountScaledDraft[nutritionKey]) ?? baseline.values[nutritionKey];
        return [nutritionKey, parsed ?? fallback];
      }),
    ) as DiaryNutritionValues;
    entryNutritionBaselineRef.current = { amount, values: nextValues };
  };

  const saveEntryAmount = (entry: DiaryEntry) => {
    const foodName = normalizeFoodDisplayName(entryNameDraftRef.current);
    if (!foodName) {
      setEntryAmountError(tx('أدخل اسمًا من حرف واحد إلى 120 حرفًا.'));
      return;
    }
    const amount = parseDecimalInput(entryAmountDraftRef.current);
    if (amount === null || amount <= 0) {
      setEntryAmountError(tx('أدخل كمية أكبر من صفر.'));
      return;
    }
    if (amount > MAX_DIARY_AMOUNT) {
      setEntryAmountError(tx('الحد الأقصى 10000 غ أو مل.'));
      return;
    }

    const nutrition = Object.fromEntries(
      DIARY_NUTRITION_KEYS.map((key) => [key, parseDecimalInput(entryNutritionDraftRef.current[key])]),
    ) as Record<DiaryNutritionKey, number | null>;
    if (DIARY_NUTRITION_KEYS.some((key) => nutrition[key] === null || nutrition[key]! < 0 || nutrition[key]! > 100000)) {
      setEntryAmountError(tx('أدخل قيمًا صحيحة من صفر إلى 100000.'));
      return;
    }

    updateEntryAmount(entry.id, amount, {
      calories: nutrition.calories!,
      protein: nutrition.protein!,
      carbs: nutrition.carbs!,
      fat: nutrition.fat!,
    }, foodName);
    setEditingEntryId(null);
    setEntryNameDraft('');
    setEntryAmountError('');
    entryNutritionBaselineRef.current = null;
    Haptics.selectionAsync().catch(() => {});
  };

  const logWater = (ml: number) => {
    addWater(ml, selectedDiaryDate);
    Haptics.selectionAsync().catch(() => {});
  };

  return (
    <View style={{ flex: 1 }}>
      <Page keyboardAware>
      <View style={logicalStyle(styles.topline)}>
          <View style={logicalStyle([styles.brandMark, { backgroundColor: colors.accent }])}>
          <Feather name="activity" size={19} color={colors.accentForeground} />
        </View>
        <Text style={logicalStyle([styles.brand, { color: colors.foreground }])}>{t('home.brand')}</Text>
        <SubscriptionEntry variant="circle" />
        <LanguageToggle />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('home.guideA11y')}
          testID="open-guide"
          onPress={() => router.push('/guide')}
          style={logicalStyle(({ pressed }) => [styles.workoutTopShortcut, { backgroundColor: colors.muted, opacity: pressed ? 0.75 : 1 }])}
        >
          <Feather name="help-circle" size={14} color={colors.foreground} />
          <Text style={logicalStyle([styles.workoutTopShortcutText, { color: colors.foreground }])}>{t('home.guide')}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('home.workoutsA11y')}
          testID="open-workouts"
          onPress={() => router.push('/workouts')}
          style={logicalStyle(({ pressed }) => [styles.workoutTopShortcut, { backgroundColor: colors.accent, opacity: pressed ? 0.75 : 1 }])}
        >
          <Feather name="activity" size={14} color={colors.accentForeground} />
          <Text style={logicalStyle([styles.workoutTopShortcutText, { color: colors.accentForeground }])}>{t('home.workouts')}</Text>
        </Pressable>
      </View>
      <UpdateBanner />
      <GuestBanner />
      <DevicePermissionCard />
      <SubscriptionEntry variant="card" />
      <WeekdayCalendar selectedDate={selectedDiaryDate} entries={entries} onSelectDate={setSelectedDiaryDate} />
      {repeatOptions.length > 0 ? (
        <Card style={logicalStyle([styles.repeatCard, { backgroundColor: colors.secondary, borderColor: colors.border }])}>
          <View style={logicalStyle(styles.repeatHeader)}>
            <Text style={logicalStyle([styles.repeatTitle, { color: colors.foreground }])}>{tx('وجبة أمس بضغطة')}</Text>
            <Text style={logicalStyle([styles.repeatHint, { color: colors.mutedForeground }])}>{tx('كرر وجبة من أمس مع نفس المقادير')}</Text>
          </View>
          <View style={logicalStyle(styles.repeatOptions)}>
            {repeatOptions.map((option) => (
              <Pressable
                key={option.meal}
                accessibilityRole="button"
                accessibilityLabel={tx('كرر {0} لليوم', mealLabel(option.meal as MealName))}
                disabled={repeatUndoIds.length > 0}
                onPress={() => repeatYesterdayMeal(option)}
                testID={`repeat-yesterday-${option.meal}`}
                style={logicalStyle(({ pressed }) => [
                  styles.repeatOption,
                  { backgroundColor: colors.card, borderColor: colors.border, opacity: repeatUndoIds.length > 0 ? 0.6 : pressed ? 0.8 : 1 },
                ])}
              >
                <View style={logicalStyle(styles.repeatOptionCopy)}>
                  <Text style={logicalStyle([styles.repeatMeal, { color: colors.foreground }])}>{tx('نفس {0} أمس؟', mealLabel(option.meal as MealName))}</Text>
                  <Text style={logicalStyle([styles.repeatNutrition, { color: colors.mutedForeground }])}>
                    {tx('{0} سعرة · {1} غ بروتين', option.calories, option.protein)}
                  </Text>
                </View>
                <Feather name="plus-circle" size={18} color={colors.primary} />
              </Pressable>
            ))}
          </View>
          {repeatUndoIds.length > 0 ? (
            <View style={logicalStyle(styles.repeatUndoRow)}>
              <Text accessibilityLiveRegion="polite" style={logicalStyle([styles.repeatFeedback, { color: colors.foreground }])}>
                {tx('تكررت وجبة {0} لليوم.', mealLabel(repeatUndoMeal as MealName))}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={undoRepeatedMeal}
                testID="undo-repeat-yesterday"
                style={logicalStyle([styles.repeatUndoButton, { backgroundColor: colors.card }])}
              >
                <Text style={logicalStyle([styles.repeatUndoText, { color: colors.primary }])}>{tx('تراجع عن التكرار')}</Text>
              </Pressable>
            </View>
          ) : null}
        </Card>
      ) : null}
      <View style={logicalStyle([
        styles.dashboardGrid,
        isDesktopDashboard && styles.dashboardGridDesktop,
      ])}>
      <View style={logicalStyle([
        styles.dashboardPrimary,
        isDesktopDashboard && styles.dashboardPrimaryDesktop,
      ])}>
      <WeeklyChallengeCard entries={entries} proteinGoal={goals.protein} streakDays={loggingStreak.days} today={todayKey()} />
      <Card style={logicalStyle([styles.streakCard, { backgroundColor: colors.secondary }])}>
        <View style={logicalStyle([styles.streakIcon, { backgroundColor: colors.accent }])}>
          <Feather name="zap" size={18} color={colors.accentForeground} />
        </View>
        <View style={logicalStyle(styles.streakCopy)}>
          <Text style={logicalStyle([styles.streakTitle, { color: colors.foreground }])}>{tx('سلسلة تسجيل أكلك')}</Text>
          <Text style={logicalStyle([styles.streakHint, { color: colors.mutedForeground }])}>
            {calorieGoalAchieved
              ? tx('أنجزت هدفك اليوم! فخورين بالتزامك واستمراريتك')
              : loggingStreak.days === 0
              ? tx('بداية ممتازة! سجّل أول وجبة اليوم وخلّينا نتابع هدفك سوا')
              : loggingStreak.loggedToday
                ? tx('يا سلام، سجّلت اليوم! خلك على راحتك 🌟')
                : tx('رجعتك اليوم تكمل السلسلة إذا يناسبك ✨')}</Text>
        </View>
        <View style={logicalStyle(styles.streakCountWrap)}>
          <Text style={logicalStyle([styles.streakCount, { color: colors.primary }])}>{loggingStreak.days}</Text>
          <Text style={logicalStyle([styles.streakDays, { color: colors.mutedForeground }])}>{tx('يوم')}</Text>
        </View>
      </Card>
      <MotivationBanner />
      <AppReviewPrompt entries={entries} ready={ready} />

      <Card style={logicalStyle([styles.heroCard, { borderColor: colors.accent }])}>
        <View style={logicalStyle(styles.heroTop)}>
          <Text style={logicalStyle([styles.heroDate, { color: colors.mutedForeground }])}>{isToday ? `${t('home.today')} · ${dateLabel}` : dateLabel}</Text>
          {!isToday ? (
            <View style={logicalStyle([styles.pastPill, { backgroundColor: colors.secondary }])}>
              <Text style={logicalStyle([styles.pastPillText, { color: colors.secondaryForeground }])}>{isFuture ? t('home.upcomingDay') : t('home.pastDay')}</Text>
            </View>
          ) : null}
        </View>
        <View style={logicalStyle(styles.heroNumbers)}>
          <View style={logicalStyle({ alignItems: 'flex-end' })}>
            <Text style={logicalStyle([styles.heroBig, { color: over > 0 ? overColor : colors.foreground }])}>
              {ready ? (over > 0 ? `+${over}` : remaining) : '—'}
            </Text>
            <Text style={logicalStyle([styles.heroCaption, { color: colors.mutedForeground }])}>
              {over > 0 ? t('home.overGoal') : t('home.remaining')}
            </Text>
          </View>
          <View style={logicalStyle({ alignItems: 'flex-start' })}>
            <Text style={logicalStyle([styles.heroSmall, { color: colors.foreground }])}>{total.calories} / {calorieGoal}</Text>
            <Text style={logicalStyle([styles.heroCaption, { color: colors.mutedForeground }])}>{t('home.eatenOfGoal')}</Text>
          </View>
        </View>
        <View style={logicalStyle([styles.calorieTrack, { backgroundColor: colors.muted }])}>
          <View style={logicalStyle([styles.calorieProgress, { width: `${progress * 100}%`, backgroundColor: over > 0 ? overColor : colors.primary }])} />
        </View>
      </Card>

      {isToday && weightSuggestionReady && weeklyWeightSuggestion &&
      dismissedWeightSuggestionId !== weeklyWeightSuggestion.id ? (
        <Card style={logicalStyle([styles.weightSuggestionCard, { backgroundColor: colors.secondary }])}>
          <View style={logicalStyle(styles.weightSuggestionHeading)}>
            <Feather name="activity" size={18} color={colors.primary} />
            <Text style={logicalStyle([styles.weightSuggestionTitle, { color: colors.foreground }])}>
              {tx('مراجعة هدف السعرات')}
            </Text>
          </View>
          <Text style={logicalStyle([styles.weightSuggestionCopy, { color: colors.foreground }])}>
            {personalProfile?.goal === 'lose'
              ? weeklyWeightSuggestion.reason === 'fast'
                ? tx('انخفض متوسط الوزن أسرع من المعتاد في فترة القياس.')
                : tx('كان متوسط الوزن ثابتًا أو انخفض ببطء خلال فترة القياس.')
              : personalProfile?.goal === 'gain'
                ? weeklyWeightSuggestion.reason === 'fast'
                  ? tx('ارتفع متوسط الوزن أسرع من المعتاد في فترة القياس.')
                  : tx('كان ارتفاع متوسط الوزن أبطأ من المتوقع في فترة القياس.')
                : tx('تحرك متوسط الوزن بعيدًا عن نطاق الثبات خلال فترة القياس.')}
          </Text>
          <Text style={logicalStyle([styles.weightSuggestionCopy, { color: colors.mutedForeground }])}>
            {tx(
              'الوزن: {0} ← {1} كغ · السعرات المسجلة: {2} ← {3} سعرة يوميًا · {4} أيام تسجيل أسبوعيًا.',
              weeklyWeightSuggestion.previousAverageWeight,
              weeklyWeightSuggestion.recentAverageWeight,
              weeklyWeightSuggestion.previousAverageCalories,
              weeklyWeightSuggestion.recentAverageCalories,
              weeklyWeightSuggestion.loggedDays,
            )}
          </Text>
          <Text style={logicalStyle([styles.weightSuggestionGoal, { color: colors.primary }])}>
            {tx('متوسط الهدف الأسبوعي: {0} ← {1} سعرة.', goals.calories, weeklyWeightSuggestion.suggestedCalories)}
          </Text>
          <Text style={logicalStyle([styles.weightSuggestionDisclaimer, { color: colors.mutedForeground }])}>
            {tx('اقتراح تقريبي للبالغين فقط. لن يتغير هدفك إلا إذا وافقت.')}
          </Text>
          <View style={logicalStyle(styles.weightSuggestionActions)}>
            <Pressable
              accessibilityRole="button"
              onPress={() => resolveWeightSuggestion(false)}
              style={logicalStyle([styles.weightSuggestionButton, { borderColor: colors.border }])}
              testID="dismiss-weekly-weight-suggestion"
            >
              <Text style={logicalStyle({ color: colors.foreground, fontSize: 12, fontWeight: '700', textAlign: 'center' })}>
                {tx('خلّني على الحالي')}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => resolveWeightSuggestion(true)}
              style={logicalStyle([styles.weightSuggestionButton, { backgroundColor: colors.primary, borderColor: colors.primary }])}
              testID="accept-weekly-weight-suggestion"
            >
              <Text style={logicalStyle({ color: colors.primaryForeground, fontSize: 12, fontWeight: '800', textAlign: 'center' })}>
                {tx('اعتماد الهدف الجديد')}
              </Text>
            </Pressable>
          </View>
        </Card>
      ) : null}

      <NutritionPager
        entries={selectedEntries}
        ready={ready}
        macroRows={macroRows}
        calories={total.calories}
        calorieGoal={calorieGoal}
        remainingCalories={remaining}
        overCalories={over}
        weeklyCaloriesAverage={weeklyCalorieSummary.averageCalories}
        weeklyDaysLogged={weeklyCalorieSummary.loggedDays}
        showVitaminsAndMinerals={personalProfile?.showVitaminsAndMinerals === true}
        onEditGoals={() => router.push('/(tabs)/profile')}
        compact={dashboardLayout === 'compact'}
      />
      {fastingClock ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/fasting')}
          testID="home-fasting-timer"
        >
          <Card style={logicalStyle([styles.fastingHomeCard, { backgroundColor: colors.card, borderColor: colors.border }])}>
            <Feather name="clock" size={18} color={fastingActive ? colors.primary : colors.mutedForeground} />
            <View style={logicalStyle({ flex: 1, gap: 3 })}>
              <Text style={logicalStyle([styles.fastingHomeTitle, { color: colors.foreground }])}>
                {fastingActive ? tx('الصيام مستمر · {0}', fastingClock.fastingHours) : tx('انتهى مؤقّت الصيام')}
              </Text>
              <Text style={logicalStyle([styles.fastingHomeTime, { color: colors.mutedForeground }])}>
                {fastingActive
                  ? tx('متبقٍ {0}', formatClockDuration(fastingClock.endsAt - fastingNow))
                  : tx('اضغط لمراجعة المؤقّت أو إغلاقه')}
              </Text>
            </View>
            <Feather name="chevron-left" size={17} color={colors.mutedForeground} />
          </Card>
        </Pressable>
      ) : null}
      {workoutEnergyEstimate ? (
        <Card style={logicalStyle([styles.workoutEnergyCard, { backgroundColor: colors.secondary }])}>
          <View style={logicalStyle(styles.weightSuggestionHeading)}>
            <Feather name="activity" size={18} color={colors.primary} />
            <Text style={logicalStyle([styles.weightSuggestionTitle, { color: colors.foreground }])}>
              {tx('حرق التمرين التقريبي')}
            </Text>
          </View>
          <Text style={logicalStyle([styles.workoutEnergyCalories, { color: colors.primary }])}>
            {tx('حوالي {0} سعرة', workoutEnergyEstimate.calories)}
          </Text>
          <Text style={logicalStyle([styles.weightSuggestionCopy, { color: colors.mutedForeground }])}>
            {tx('{0} دقيقة · {1} جولة · {2} تكرار · حجم مرفوع {3} كغ', workoutEnergyEstimate.durationMinutes, workoutEnergyEstimate.completedSets, workoutEnergyEstimate.repetitions, workoutEnergyEstimate.volumeKg)}
          </Text>
          <Text style={logicalStyle([styles.weightSuggestionDisclaimer, { color: colors.mutedForeground }])}>
            {tx('تقدير تقريبي يعتمد على نوع التمرين ووزن الجسم والوقت المسجل؛ قد يشمل الراحة، ولا يُضاف إلى هدف الأكل اليومي.')}
          </Text>
        </Card>
      ) : null}

      </View>
      <View style={logicalStyle([
        styles.dashboardSecondary,
        isDesktopDashboard && styles.dashboardSecondaryDesktop,
      ])}>
      <View style={logicalStyle(styles.quickGrid)}>
        <QuickTile
          strong
          icon="plus"
          label={tx('سجّل وجبتك')}
          sub={tx('اختر طريقة التسجيل التي تناسبك')}
          onPress={() => setQuickAddOpen(true)}
          testID="add-meal"
        />
        <QuickTile
          icon="mic"
          label={tx('سجّل بالصوت')}
          sub={tx('تحدث عن وجبتك')}
          onPress={() => router.push({ pathname: '/quick-food', params: { mode: 'voice' } })}
          testID="quick-voice-meal"
        />
      </View>

      <NutritionTipPreview />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tx('افتح وصفاتي')}
        testID="open-recipes"
        onPress={() => router.push('/recipes')}
      >
        <Card style={logicalStyle(styles.suggestionCard)}>
          <View style={logicalStyle([styles.suggestionIcon, { backgroundColor: colors.secondary }])}>
            <Feather name="book" size={18} color={colors.secondaryForeground} />
          </View>
          <View style={logicalStyle(styles.suggestionContent)}>
            <Text style={logicalStyle([styles.suggestionTitle, { color: colors.foreground }])}>{tx('وصفاتي')}</Text>
            <Text style={logicalStyle([styles.suggestionSubtitle, { color: colors.mutedForeground }])}>{tx('احفظ طبخك البيتي وسجّله بالحصة أو بالجرام')}</Text>
          </View>
          <Feather name="arrow-left" size={17} color={colors.primary} />
        </Card>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tx('شارك إنجاز اليوم')}
        testID="open-achievement-share"
        onPress={() => router.push('/share-achievement')}
      >
        <Card style={logicalStyle(styles.suggestionCard)}>
          <View style={logicalStyle([styles.suggestionIcon, { backgroundColor: colors.accent }])}>
            <Feather name="share-2" size={18} color={colors.accentForeground} />
          </View>
          <View style={logicalStyle(styles.suggestionContent)}>
            <Text style={logicalStyle([styles.suggestionTitle, { color: colors.foreground }])}>{tx('شارك إنجاز اليوم')}</Text>
            <Text style={logicalStyle([styles.suggestionSubtitle, { color: colors.mutedForeground }])}>{tx('بطاقة يومية بلا بريد أو وزن')}</Text>
          </View>
          <Feather name="arrow-left" size={17} color={colors.primary} />
        </Card>
      </Pressable>

      <Card style={logicalStyle(styles.waterCard)}>
        <View style={logicalStyle(styles.waterHead)}>
          <View style={logicalStyle([styles.waterIcon, { backgroundColor: colors.secondary }])}>
            <Feather name="droplet" size={17} color={colors.secondaryForeground} />
          </View>
          <View style={logicalStyle({ flex: 1, alignItems: 'flex-end' })}>
            <Text style={logicalStyle([styles.waterTitle, { color: colors.foreground }])}>{tx('الماء ')}{isToday ? tx('اليوم') : `· ${dateLabel}`}</Text>
            <Text style={logicalStyle([styles.waterSub, { color: colors.mutedForeground }])}>{water} / {waterGoal} {tx(' مل')}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tx('إنقاص 250 مل')}
            disabled={water <= 0}
            onPress={() => logWater(-250)}
            testID="water-minus"
            style={logicalStyle([styles.waterBtn, { backgroundColor: colors.muted, opacity: water <= 0 ? 0.4 : 1 }])}
          >
            <Feather name="minus" size={16} color={colors.foreground} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tx('أضف كوب ماء 250 مل')}
            onPress={() => logWater(250)}
            testID="water-add"
            style={logicalStyle([styles.waterAdd, { backgroundColor: colors.primary }])}
          >
            <Feather name="plus" size={15} color={colors.primaryForeground} />
            <Text style={logicalStyle([styles.waterAddText, { color: colors.primaryForeground }])}>250</Text>
          </Pressable>
        </View>
        <View style={logicalStyle([styles.calorieTrack, { backgroundColor: colors.muted, height: 8 }])}>
          <View style={logicalStyle([styles.calorieProgress, { height: 8, width: `${Math.min(water / Math.max(waterGoal, 1), 1) * 100}%`, backgroundColor: colors.protein }])} />
        </View>
        {isToday && waterGoal > 0 ? (
          <Text style={logicalStyle([styles.waterEncouragement, { color: colors.mutedForeground }])}>
            {water >= waterGoal
              ? tx('وصلت لهدفك المسجّل اليوم 💧')
              : water === 0
                ? tx('كوب واحد كبداية لطيفة 💧')
                : tx('خطوة صغيرة، وكمل على راحتك 💧')}
          </Text>
        ) : null}
      </Card>

      <StepActivityCard />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tx('افتح مقارنة الوجبات والاقتراحات')}
        testID="open-meal-suggestions"
        onPress={() => router.push('/meal-suggestions')}
      >
        <Card style={logicalStyle(styles.suggestionCard)}>
          <View style={logicalStyle([styles.suggestionIcon, { backgroundColor: colors.accent }])}>
            <Feather name="coffee" size={18} color={colors.accentForeground} />
          </View>
          <View style={logicalStyle(styles.suggestionContent)}>
            <Text style={logicalStyle([styles.suggestionTitle, { color: colors.foreground }])}>{tx('وجبتك الجاية؟ ✨')}</Text>
            <Text style={logicalStyle([styles.suggestionSubtitle, { color: colors.mutedForeground }])}>
              {remainingMeals > 0
                ? tx('{0} وجبات متبقية · {1} سعرة', remainingMeals, remaining)
                : tx('وصلت لعدد الوجبات المحدد · {0} سعرة متبقية', remaining)}
            </Text>
          </View>
          <Feather name="arrow-left" size={17} color={colors.primary} />
        </Card>
      </Pressable>

      </View>
      </View>

      <View style={logicalStyle(styles.mealsHeader)}>
        <SectionTitle>{t('home.mealsTitle')}</SectionTitle>
        <Text style={logicalStyle([styles.mutedText, { color: colors.mutedForeground }])}>{selectedEntries.length} {tx(' عناصر')}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tx('افتح المفضلة')}
          onPress={() => router.push({ pathname: '/(tabs)/search', params: { view: 'favorites' } })}
          testID="open-food-favorites"
          style={logicalStyle(({ pressed }) => [
            styles.mealRepeat,
            { backgroundColor: colors.muted, opacity: pressed ? 0.7 : 1 },
          ])}
        >
          <Feather name="heart" size={14} color={colors.primary} />
        </Pressable>
      </View>
      {meals.map((meal) => {
        const mealEntries = mealEntriesByName.get(meal) ?? [];
        const mealCalories = mealEntries.reduce((sum, entry) => sum + entry.calories, 0);
        return (
          <Card key={meal} style={logicalStyle(styles.mealCard)}>
            <View style={logicalStyle(styles.mealHeading)}>
              <Text style={logicalStyle([styles.mealTitle, { color: colors.foreground }])}>{mealLabel(meal)}</Text>
              <Text style={logicalStyle([styles.mealCalories, { color: colors.mutedForeground }])}>{mealCalories} {tx(' سعرة')}</Text>
              {mealEntries.length > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tx('كرر {0}', mealLabel(meal))}
                  hitSlop={6}
                  onPress={() => router.push({ pathname: '/repeat-meal', params: { date: selectedDiaryDate, meal } })}
                  testID={`home-repeat-${meal}`}
                  style={logicalStyle([styles.mealRepeat, { backgroundColor: colors.muted }])}
                >
                  <Feather name="repeat" size={13} color={colors.foreground} />
                </Pressable>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tx('أضف إلى {0}', mealLabel(meal))}
                  hitSlop={6}
                  onPress={() => router.push('/(tabs)/search')}
                  style={logicalStyle([styles.mealRepeat, { backgroundColor: colors.muted }])}
                >
                  <Feather name="plus" size={14} color={colors.primary} />
                </Pressable>
              )}
              {mealEntries.length > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tx('أضف {0} لوصفاتي', mealLabel(meal))}
                  hitSlop={6}
                  onPress={() => router.push({ pathname: '/recipes', params: { fromDate: selectedDiaryDate, fromMeal: meal } })}
                  testID={`home-save-recipe-${meal}`}
                  style={logicalStyle([styles.mealRepeat, { backgroundColor: colors.muted }])}
                >
                  <Feather name="book-open" size={13} color={colors.primary} />
                </Pressable>
              ) : null}
            </View>
            {mealEntries.map((entry) => (
              <React.Fragment key={entry.id}>
                <HomeMealFoodLine
                  entry={entry}
                  favorite={isFavorite(entry.food)}
                  colors={colors}
                  onToggleFavorite={toggleMealFavorite}
                  onEdit={startAmountEdit}
                  onRemove={askRemove}
                />
                {editingEntryId === entry.id ? (
                  <View style={logicalStyle([styles.amountEditor, { backgroundColor: colors.secondary }])}>
                    <Field
                      label={tx('اسم الطعام')}
                      value={entryNameDraft}
                      onChangeText={changeEntryNameDraft}
                      maxLength={120}
                      returnKeyType="done"
                      hint={tx('سيُحفظ الاسم الجديد للاستخدام القادم؛ السجلات السابقة تبقى كما سُجلت.')}
                      testID={`entry-name-${entry.id}`}
                    />
                    <Text style={logicalStyle({ color: colors.foreground, fontSize: 12, fontWeight: '800', textAlign: 'right' })}>
                      {tx('كمية الوجبة ({0})', foodAmountUnit(entry.food))}
                    </Text>
                    <TextInput
                      accessibilityLabel={tx('كمية الوجبة ({0})', foodAmountUnit(entry.food))}
                      keyboardType="decimal-pad"
                      returnKeyType="done"
                      value={entryAmountDraft}
                      onChangeText={changeEntryAmountDraft}
                      style={logicalStyle([styles.amountInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.card }])}
                      testID={`entry-amount-${entry.id}`}
                    />
                    <Text style={logicalStyle({ color: colors.foreground, fontSize: 12, fontWeight: '800', textAlign: 'right', marginTop: 4 })}>
                      {tx('القيم للكمية المحددة')}
                    </Text>
                    <Text style={logicalStyle({ color: colors.mutedForeground, fontSize: 11, lineHeight: 16, textAlign: 'right' })}>
                      {tx('هذه القيم تخص هذه الحصة؛ عدّلها إذا أضفت مكوّنًا مثل الزيت.')}
                    </Text>
                    <View style={logicalStyle(styles.entryNutritionGrid)}>
                      <View style={logicalStyle(styles.entryNutritionRow)}>
                        <View style={logicalStyle(styles.entryNutritionField)}>
                          <Text style={logicalStyle({ color: colors.mutedForeground, fontSize: 11, fontWeight: '700', textAlign: 'right' })}>{tx('السعرات (kcal)')}</Text>
                          <TextInput
                            accessibilityLabel={tx('السعرات (kcal)')}
                            keyboardType="number-pad"
                            returnKeyType="done"
                            value={entryNutritionDraft.calories}
                            onChangeText={(value) => changeEntryNutritionDraft('calories', value)}
                            style={logicalStyle([styles.amountInput, styles.entryNutritionInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.card }])}
                            testID={`entry-calories-${entry.id}`}
                          />
                        </View>
                        <View style={logicalStyle(styles.entryNutritionField)}>
                          <Text style={logicalStyle({ color: colors.mutedForeground, fontSize: 11, fontWeight: '700', textAlign: 'right' })}>{tx('البروتين (غ)')}</Text>
                          <TextInput
                            accessibilityLabel={tx('البروتين (غ)')}
                            keyboardType="decimal-pad"
                            returnKeyType="done"
                            value={entryNutritionDraft.protein}
                            onChangeText={(value) => changeEntryNutritionDraft('protein', value)}
                            style={logicalStyle([styles.amountInput, styles.entryNutritionInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.card }])}
                            testID={`entry-protein-${entry.id}`}
                          />
                        </View>
                      </View>
                      <View style={logicalStyle(styles.entryNutritionRow)}>
                        <View style={logicalStyle(styles.entryNutritionField)}>
                          <Text style={logicalStyle({ color: colors.mutedForeground, fontSize: 11, fontWeight: '700', textAlign: 'right' })}>{tx('الكربوهيدرات (غ)')}</Text>
                          <TextInput
                            accessibilityLabel={tx('الكربوهيدرات (غ)')}
                            keyboardType="decimal-pad"
                            returnKeyType="done"
                            value={entryNutritionDraft.carbs}
                            onChangeText={(value) => changeEntryNutritionDraft('carbs', value)}
                            style={logicalStyle([styles.amountInput, styles.entryNutritionInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.card }])}
                            testID={`entry-carbs-${entry.id}`}
                          />
                        </View>
                        <View style={logicalStyle(styles.entryNutritionField)}>
                          <Text style={logicalStyle({ color: colors.mutedForeground, fontSize: 11, fontWeight: '700', textAlign: 'right' })}>{tx('الدهون (غ)')}</Text>
                          <TextInput
                            accessibilityLabel={tx('الدهون (غ)')}
                            keyboardType="decimal-pad"
                            returnKeyType="done"
                            value={entryNutritionDraft.fat}
                            onChangeText={(value) => changeEntryNutritionDraft('fat', value)}
                            style={logicalStyle([styles.amountInput, styles.entryNutritionInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.card }])}
                            testID={`entry-fat-${entry.id}`}
                          />
                        </View>
                      </View>
                    </View>
                    {entryAmountError ? (
                      <Text accessibilityLiveRegion="polite" style={logicalStyle({ color: colors.destructive, fontSize: 12, textAlign: 'right' })} testID="entry-amount-error">
                        {entryAmountError}
                      </Text>
                    ) : null}
                    <View style={logicalStyle({ flexDirection: 'row-reverse', gap: 8 })}>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => saveEntryAmount(entry)}
                        testID={`save-entry-edit-${entry.id}`}
                        style={logicalStyle([styles.amountAction, { backgroundColor: colors.primary }])}
                      >
                        <Text style={logicalStyle({ color: colors.primaryForeground, fontSize: 12, fontWeight: '800' })}>{tx('حفظ التعديلات')}</Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                          setEditingEntryId(null);
                          setEntryNameDraft('');
                          setEntryAmountError('');
                          entryNutritionBaselineRef.current = null;
                        }}
                        style={logicalStyle([styles.amountAction, { backgroundColor: colors.muted }])}
                      >
                        <Text style={logicalStyle({ color: colors.foreground, fontSize: 12, fontWeight: '700' })}>{tx('إلغاء')}</Text>
                      </Pressable>
                    </View>
                  </View>
                ) : null}
              </React.Fragment>
            ))}
          </Card>
        );
      })}
      </Page>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tx('إضافة وجبة سريعة')}
        testID="quick-add-fab"
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          setQuickAddOpen(true);
        }}
        style={logicalStyle(({ pressed }) => [
          styles.quickAddFab,
          {
            backgroundColor: colors.primary,
            shadowColor: colors.foreground,
            bottom: (Platform.OS === 'web' ? 84 : 68) + Math.max(insets.bottom, 8) + 12,
            opacity: pressed ? 0.88 : 1,
            transform: [{ scale: pressed ? 0.94 : 1 }],
          },
        ])}
      >
        <Feather name="plus" size={28} color={colors.primaryForeground} />
      </Pressable>
      <QuickAddSheet visible={quickAddOpen} onClose={() => setQuickAddOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  streakCard: { flexDirection: 'row-reverse', alignItems: 'center', gap: 11, paddingVertical: 12 },
  streakIcon: { width: 39, height: 39, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  streakCopy: { flex: 1, alignItems: 'flex-end', gap: 3 },
  repeatCard: { gap: 10, padding: 13, borderWidth: 1 },
  repeatHeader: { alignItems: 'flex-end', gap: 3 },
  repeatTitle: { fontSize: 15, fontWeight: '800', textAlign: 'right' },
  repeatHint: { fontSize: 11, textAlign: 'right' },
  repeatOptions: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
  repeatOption: { flex: 1, minWidth: 145, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 11, paddingVertical: 10, borderRadius: 13, borderWidth: 1 },
  repeatOptionCopy: { flex: 1, alignItems: 'flex-end', gap: 3 },
  repeatMeal: { fontSize: 12, fontWeight: '800', textAlign: 'right' },
  repeatNutrition: { fontSize: 10, textAlign: 'right' },
  repeatUndoRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  repeatFeedback: { flex: 1, fontSize: 11, textAlign: 'right' },
  repeatUndoButton: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10 },
  repeatUndoText: { fontSize: 11, fontWeight: '800' },
  streakTitle: { fontSize: 13, fontWeight: '800', textAlign: 'right' },
  streakHint: { fontSize: 10, lineHeight: 15, textAlign: 'right', writingDirection: 'rtl' },
  streakCountWrap: { minWidth: 43, alignItems: 'center' },
  streakCount: { fontSize: 22, fontWeight: '900', fontVariant: ['tabular-nums'] },
  streakDays: { fontSize: 9, fontWeight: '700' },
  heroCard: { gap: 16, padding: 20, borderWidth: 1.5 },
  heroTop: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  heroDate: { fontSize: 13, fontWeight: '700', textAlign: 'right' },
  pastPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  pastPillText: { fontSize: 11, fontWeight: '800' },
  heroNumbers: { flexDirection: 'row-reverse', alignItems: 'flex-end', justifyContent: 'space-between' },
  heroBig: { fontSize: 50, lineHeight: 56, fontWeight: '800', letterSpacing: -1.5 },
  heroSmall: { fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
  heroCaption: { fontSize: 12 },
  calorieSummary: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, gap: 8, marginTop: 3 },
  calorieSummaryMetrics: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12 },
  calorieMetric: { flex: 1, gap: 3, alignItems: 'flex-end' },
  calorieSummaryDivider: { width: 1, height: 36 },
  calorieSummaryTrack: { height: 4, borderRadius: 2, overflow: 'hidden', flexDirection: 'row-reverse' },
  calorieSummaryProgress: { height: 4, borderRadius: 2 },
  quickGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10 },
  fastingHomeCard: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, borderWidth: 1 },
  fastingHomeTitle: { fontSize: 13, fontWeight: '800', textAlign: 'right' },
  fastingHomeTime: { fontSize: 12, textAlign: 'right' },
  weightSuggestionCard: { gap: 9 },
  weightSuggestionHeading: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  weightSuggestionTitle: { flex: 1, fontSize: 15, fontWeight: '900', textAlign: 'right' },
  weightSuggestionCopy: { fontSize: 12, lineHeight: 19, textAlign: 'right', writingDirection: 'rtl' },
  weightSuggestionGoal: { fontSize: 14, fontWeight: '800', textAlign: 'right' },
  weightSuggestionDisclaimer: { fontSize: 11, lineHeight: 17, textAlign: 'right', writingDirection: 'rtl' },
  weightSuggestionActions: { flexDirection: 'row-reverse', gap: 8 },
  weightSuggestionButton: { flex: 1, minHeight: 42, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  dashboardGrid: { gap: 16 },
  dashboardGridDesktop: { flexDirection: 'row-reverse', alignItems: 'flex-start' },
  dashboardPrimary: { width: '100%', gap: 16 },
  dashboardPrimaryDesktop: { width: 0, flex: 1.25, minWidth: 0 },
  dashboardSecondary: { width: '100%', gap: 16 },
  dashboardSecondaryDesktop: { width: 0, flex: 1, minWidth: 0 },
  workoutEnergyCard: { gap: 8 },
  workoutEnergyCalories: { fontSize: 19, fontWeight: '900', textAlign: 'right' },
  quickTile: { flexBasis: '47%', flexGrow: 1, borderWidth: 1, borderRadius: 21, padding: 14, gap: 7, alignItems: 'flex-end', minHeight: 108 },
  quickTileWide: { flexBasis: '100%', flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', minHeight: 82, paddingHorizontal: 17 },
  quickWideContent: { flex: 1, flexDirection: 'row-reverse', alignItems: 'center', gap: 12 },
  quickWideCopy: { flex: 1, alignItems: 'flex-end', gap: 4 },
  quickIcon: { width: 38, height: 38, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  quickLabel: { fontSize: 14, fontWeight: '800', textAlign: 'right' },
  quickSub: { fontSize: 12, textAlign: 'right' },
  waterCard: { gap: 13, paddingVertical: 16 },
  waterHead: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  waterIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  waterTitle: { fontSize: 14, fontWeight: '800', textAlign: 'right' },
  waterSub: { fontSize: 12 },
  waterEncouragement: { fontSize: 11, lineHeight: 16, textAlign: 'right', marginTop: 5 },
  waterBtn: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  waterAdd: { flexDirection: 'row-reverse', alignItems: 'center', gap: 4, height: 40, paddingHorizontal: 12, borderRadius: 13 },
  waterAddText: { fontSize: 13, fontWeight: '800' },
  mealRepeat: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  topline: { flexDirection: 'row-reverse', alignItems: 'center', gap: 9, marginBottom: 2 },
  brandMark: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  brand: { fontSize: 17, fontWeight: '800' },
  workoutTopShortcut: { marginRight: 'auto', flexDirection: 'row-reverse', alignItems: 'center', gap: 5, paddingVertical: 7, paddingHorizontal: 11, borderRadius: 30 },
  workoutTopShortcutText: { fontSize: 12, fontWeight: '800' },
  calendarCard: { gap: 13, paddingVertical: 14, paddingHorizontal: 12 },
  calendarHeader: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  calendarHeading: { flex: 1, alignItems: 'center', gap: 2 },
  calendarMonth: { fontSize: 13, fontWeight: '800', textAlign: 'center' },
  calendarHint: { fontSize: 11, textAlign: 'center' },
  calendarHeaderActions: { flexDirection: 'row-reverse', alignItems: 'center', gap: 5 },
  calendarArrow: { width: 31, height: 31, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  todayShortcut: { paddingHorizontal: 4, paddingVertical: 6 },
  todayShortcutText: { fontSize: 11, fontWeight: '800' },
  weekRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'flex-start' },
  dayButton: { flex: 1, minWidth: 0, alignItems: 'center', gap: 6 },
  dayPressed: { opacity: 0.65 },
  dayName: { width: '100%', fontSize: 9.5, textAlign: 'center' },
  dayNameSelected: { fontWeight: '800' },
  dayCircle: { width: 37, height: 37, borderRadius: 19, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  dayCircleLogged: { borderWidth: 1.5 },
  dayNumber: { fontSize: 13, fontWeight: '700' },
  dayIndicator: { width: 4, height: 4, borderRadius: 2 },
  calorieCard: { gap: 17 },
  calorieTop: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' },
  calorieNumber: { fontSize: 42, lineHeight: 48, fontWeight: '800' },
  calorieCaption: { fontSize: 13 },
  calorieIcon: { width: 46, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  calorieTrack: { height: 11, borderRadius: 10, overflow: 'hidden', alignItems: 'flex-end', flexDirection: 'row-reverse' },
  calorieProgress: { height: 11, borderRadius: 10 },
  calorieFoot: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' },
  remaining: { fontSize: 13, fontWeight: '800' },
  macroGrid: { flexDirection: 'row-reverse', gap: 9 },
  macroTile: { flex: 1, paddingVertical: 13, paddingHorizontal: 9, alignItems: 'flex-end', gap: 5, borderRadius: 18 },
  macroAmount: { fontSize: 19, fontWeight: '800' },
  macroName: { fontSize: 11, textAlign: 'right' },
  dot: { width: 7, height: 7, borderRadius: 4, marginTop: 3 },
  progressCard: { gap: 17 },
  suggestionCard: { flexDirection: 'row-reverse', alignItems: 'center', gap: 11, paddingVertical: 15 },
  suggestionIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  suggestionContent: { flex: 1, alignItems: 'flex-end', gap: 4 },
  suggestionTitle: { fontSize: 15, fontWeight: '800', textAlign: 'right' },
  suggestionSubtitle: { fontSize: 12.5, lineHeight: 18, textAlign: 'right' },
  quickActions: { gap: 10 },
  mealsHeader: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', marginTop: 2 },
  mutedText: { fontSize: 12 },
  mealCard: { gap: 13, paddingVertical: 17 },
  mealHeading: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  mealTitle: { flex: 1, fontSize: 16, fontWeight: '800', textAlign: 'right' },
  mealCalories: { fontSize: 12 },
  emptyMeal: { textAlign: 'right', fontSize: 13, paddingVertical: 2 },
  foodLine: { flexDirection: 'row-reverse', alignItems: 'center', gap: 11, borderTopWidth: 1, paddingTop: 12 },
  foodInfo: { flex: 1, alignItems: 'flex-end', gap: 4 },
  foodTitle: { fontSize: 14, fontWeight: '700' },
  foodMeta: { fontSize: 12 },
  foodDot: { width: 28, height: 28, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  amountEditor: { marginTop: 9, marginHorizontal: 38, padding: 11, borderRadius: 14, gap: 8 },
  amountInput: { minHeight: 43, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, textAlign: 'right', fontSize: 16 },
  entryNutritionGrid: { gap: 8, marginTop: 2 },
  entryNutritionRow: { flexDirection: 'row-reverse', gap: 8 },
  entryNutritionField: { flex: 1, gap: 4 },
  entryNutritionInput: { minHeight: 40, fontSize: 14 },
  amountAction: { minHeight: 36, paddingHorizontal: 13, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  quickAddFab: {
    position: 'absolute',
    right: 18,
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 7,
    zIndex: 20,
  },
});
