import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { ActionButton, Card, Heading, MacroBar, Page, SectionTitle } from '@/components/MacroUI';
import { MotivationBanner } from '@/components/MotivationBanner';
import { todayKey, useMacro, type DiaryEntry, type MealName } from '@/context/MacroContext';
import { useColors } from '@/hooks/useColors';
import { foodAmountUnit } from '@/lib/foods';

const WEEKDAY_NAMES = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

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
  const colors = useColors();
  const today = todayKey();
  const days = weekDates(selectedDate);
  const loggedDates = new Set(entries.map((entry) => entry.date));
  const monthLabel = dateFromKey(selectedDate).toLocaleDateString('ar-SA', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <Card style={styles.calendarCard}>
      <View style={styles.calendarHeader}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="الأسبوع السابق"
          onPress={() => onSelectDate(shiftDate(selectedDate, -7))}
          style={({ pressed }) => [styles.calendarArrow, { backgroundColor: colors.muted, opacity: pressed ? 0.65 : 1 }]}
          testID="previous-week"
        >
          <Feather name="chevron-right" size={17} color={colors.foreground} />
        </Pressable>
        <View style={styles.calendarHeading}>
          <Text style={[styles.calendarMonth, { color: colors.foreground }]}>{monthLabel}</Text>
          <Text style={[styles.calendarHint, { color: colors.mutedForeground }]}>اختر يومًا لعرض وتعديل سجله</Text>
        </View>
        <View style={styles.calendarHeaderActions}>
          {selectedDate !== today ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="العودة إلى اليوم"
              onPress={() => onSelectDate(today)}
              style={styles.todayShortcut}
              testID="jump-to-today"
            >
              <Text style={[styles.todayShortcutText, { color: colors.primary }]}>اليوم</Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="الأسبوع التالي"
            onPress={() => onSelectDate(shiftDate(selectedDate, 7))}
            style={({ pressed }) => [styles.calendarArrow, { backgroundColor: colors.muted, opacity: pressed ? 0.65 : 1 }]}
            testID="next-week"
          >
            <Feather name="chevron-left" size={17} color={colors.foreground} />
          </Pressable>
        </View>
      </View>

      <View style={styles.weekRow}>
        {days.map((dateKey) => {
          const date = dateFromKey(dateKey);
          const isSelected = dateKey === selectedDate;
          const isToday = dateKey === today;
          const hasEntries = loggedDates.has(dateKey);
          const label = date.toLocaleDateString('ar-SA', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          });
          return (
            <Pressable
              key={dateKey}
              accessibilityRole="button"
              accessibilityLabel={`${label}${isSelected ? '، محدد' : ''}`}
              accessibilityState={{ selected: isSelected }}
              onPress={() => onSelectDate(dateKey)}
              style={({ pressed }) => [styles.dayButton, pressed && styles.dayPressed]}
              testID={`select-day-${dateKey}`}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.dayName,
                  { color: isSelected || isToday ? colors.primary : colors.mutedForeground },
                  isSelected && styles.dayNameSelected,
                ]}
              >
                {WEEKDAY_NAMES[date.getDay()]}
              </Text>
              <View
                style={[
                  styles.dayCircle,
                  {
                    backgroundColor: isSelected ? colors.primary : colors.card,
                    borderColor: isSelected ? colors.primary : hasEntries ? colors.primary : colors.border,
                  },
                  hasEntries && !isSelected && styles.dayCircleLogged,
                ]}
              >
                <Text style={[styles.dayNumber, { color: isSelected ? colors.primaryForeground : colors.foreground }]}>
                  {date.getDate()}
                </Text>
              </View>
              <View
                style={[
                  styles.dayIndicator,
                  { backgroundColor: hasEntries ? (isSelected ? colors.primaryForeground : colors.primary) : 'transparent' },
                ]}
              />
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

export default function TodayScreen() {
  const colors = useColors();
  const {
    entries,
    goals,
    ready,
    removeEntry,
    mealCountGoal,
    selectedDiaryDate,
    setSelectedDiaryDate,
  } = useMacro();
  const macroColors = { protein: colors.protein, carbs: colors.carbs, fat: colors.fat };
  const selectedEntries = entries.filter((entry) => entry.date === selectedDiaryDate);
  const total = sumEntries(selectedEntries);
  const remaining = Math.max(goals.calories - total.calories, 0);
  const loggedMeals = new Set(selectedEntries.map((entry) => entry.meal.trim()).filter(Boolean)).size;
  const remainingMeals = Math.max(mealCountGoal - loggedMeals, 0);
  const defaultMeals: MealName[] = ['الفطور', 'الغداء', 'العشاء', 'وجبة خفيفة'];
  const customMeals = [...new Set(selectedEntries.map((entry) => entry.meal))]
    .filter((meal) => !defaultMeals.includes(meal));
  const meals = [...defaultMeals, ...customMeals];
  const selectedDate = dateFromKey(selectedDiaryDate);
  const isToday = selectedDiaryDate === todayKey();
  const dateLabel = selectedDate.toLocaleDateString('ar-SA', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const askRemove = (entry: DiaryEntry) => {
    Alert.alert('حذف الصنف؟', `سيتم حذف ${entry.food.name} من سجل هذا اليوم.`, [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'حذف', style: 'destructive', onPress: () => removeEntry(entry.id) },
    ]);
  };

  return (
    <Page>
      <View style={styles.topline}>
        <View style={[styles.brandMark, { backgroundColor: colors.accent }]}>
          <Feather name="activity" size={19} color={colors.accentForeground} />
        </View>
        <Text style={[styles.brand, { color: colors.foreground }]}>ماكروز</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="افتح التمارين والجداول"
          testID="open-workouts"
          onPress={() => router.push('/workouts')}
          style={({ pressed }) => [
            styles.workoutTopShortcut,
            { backgroundColor: colors.accent, opacity: pressed ? 0.75 : 1 },
          ]}
        >
          <Feather name="activity" size={14} color={colors.accentForeground} />
          <Text style={[styles.workoutTopShortcutText, { color: colors.accentForeground }]}>تمارين</Text>
        </Pressable>
      </View>
      <WeekdayCalendar
        selectedDate={selectedDiaryDate}
        entries={entries}
        onSelectDate={setSelectedDiaryDate}
      />
      <Heading title={isToday ? 'ملخص اليوم' : 'ملخص اليوم المحدد'} subtitle={dateLabel} />
      <MotivationBanner />

      <Card style={styles.calorieCard}>
        <View style={styles.calorieTop}>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={[styles.calorieNumber, { color: colors.foreground }]}>{ready ? total.calories : '—'}</Text>
            <Text style={[styles.calorieCaption, { color: colors.mutedForeground }]}>سعرة مستهلكة</Text>
          </View>
          <View style={[styles.calorieIcon, { backgroundColor: colors.accent }]}>
            <Feather name="target" size={22} color={colors.accentForeground} />
          </View>
        </View>
        <View style={[styles.calorieTrack, { backgroundColor: colors.muted }]}>
          <View
            style={[
              styles.calorieProgress,
              {
                width: `${Math.min(total.calories / Math.max(goals.calories, 1), 1) * 100}%`,
                backgroundColor: colors.primary,
              },
            ]}
          />
        </View>
        <View style={styles.calorieFoot}>
          <Text style={[styles.calorieCaption, { color: colors.mutedForeground }]}>هدفك {goals.calories}</Text>
          <Text style={[styles.remaining, { color: colors.primary }]}>{remaining} متبقية</Text>
        </View>
      </Card>

      <View style={styles.macroGrid}>
        <Card style={styles.macroTile}>
          <Text style={[styles.macroAmount, { color: colors.foreground }]}>{Math.round(total.protein)} غ</Text>
          <Text style={[styles.macroName, { color: colors.mutedForeground }]}>بروتين</Text>
          <View style={[styles.dot, { backgroundColor: macroColors.protein }]} />
        </Card>
        <Card style={styles.macroTile}>
          <Text style={[styles.macroAmount, { color: colors.foreground }]}>{Math.round(total.carbs)} غ</Text>
          <Text style={[styles.macroName, { color: colors.mutedForeground }]}>كربوهيدرات</Text>
          <View style={[styles.dot, { backgroundColor: macroColors.carbs }]} />
        </Card>
        <Card style={styles.macroTile}>
          <Text style={[styles.macroAmount, { color: colors.foreground }]}>{Math.round(total.fat)} غ</Text>
          <Text style={[styles.macroName, { color: colors.mutedForeground }]}>دهون</Text>
          <View style={[styles.dot, { backgroundColor: macroColors.fat }]} />
        </Card>
      </View>

      <Card style={styles.progressCard}>
        <SectionTitle>تقدم الماكروز</SectionTitle>
        <MacroBar label="بروتين" value={total.protein} goal={goals.protein} tint={macroColors.protein} />
        <MacroBar label="كربوهيدرات" value={total.carbs} goal={goals.carbs} tint={macroColors.carbs} />
        <MacroBar label="دهون" value={total.fat} goal={goals.fat} tint={macroColors.fat} />
      </Card>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="افتح مقارنة الوجبات والاقتراحات"
        testID="open-meal-suggestions"
        onPress={() => router.push('/meal-suggestions')}
      >
        <Card style={styles.suggestionCard}>
          <View style={[styles.suggestionIcon, { backgroundColor: colors.accent }]}>
            <Feather name="coffee" size={18} color={colors.accentForeground} />
          </View>
          <View style={styles.suggestionContent}>
            <Text style={[styles.suggestionTitle, { color: colors.foreground }]}>وش تأكل بعد؟</Text>
            <Text style={[styles.suggestionSubtitle, { color: colors.mutedForeground }]}>
              {remainingMeals > 0
                ? `${remainingMeals} وجبات متبقية · ${remaining} سعرة`
                : `وصلت لعدد الوجبات المحدد · ${remaining} سعرة متبقية`}
            </Text>
          </View>
          <Feather name="arrow-left" size={17} color={colors.primary} />
        </Card>
      </Pressable>

      <View style={styles.quickActions}>
        <ActionButton
          title="اكتب وش أكلت"
          onPress={() => router.push('/quick-food')}
          icon={<Feather name="zap" size={18} color={colors.primaryForeground} />}
          testID="quick-add-food"
        />
        <ActionButton
          title="ابحث عن منتج أو وجبة"
          secondary
          onPress={() => router.push('/(tabs)/search')}
          icon={<Feather name="search" size={18} color={colors.secondaryForeground} />}
          testID="add-meal"
        />
        <ActionButton
          title="امسح باركود"
          secondary
          onPress={() => router.push('/scan')}
          icon={<Feather name="camera" size={18} color={colors.secondaryForeground} />}
          testID="scan-barcode"
        />
        <ActionButton
          title="صوّر المنتج لاستخراج الماكروز"
          secondary
          onPress={() => router.push('/manual-food')}
          icon={<Feather name="image" size={18} color={colors.secondaryForeground} />}
          testID="analyze-product-photo"
        />
      </View>

      <View style={styles.mealsHeader}>
        <SectionTitle>وجباتك</SectionTitle>
        <Text style={[styles.mutedText, { color: colors.mutedForeground }]}>{selectedEntries.length} عناصر</Text>
      </View>
      {meals.map((meal) => {
        const mealEntries = selectedEntries.filter((entry) => entry.meal === meal);
        const mealCalories = mealEntries.reduce((sum, entry) => sum + entry.calories, 0);
        return (
          <Card key={meal} style={styles.mealCard}>
            <View style={styles.mealHeading}>
              <Text style={[styles.mealCalories, { color: colors.mutedForeground }]}>{mealCalories} سعرة</Text>
              <Text style={[styles.mealTitle, { color: colors.foreground }]}>{meal}</Text>
            </View>
            {mealEntries.length === 0 ? (
              <Text style={[styles.emptyMeal, { color: colors.mutedForeground }]}>لم تسجل أي شيء بعد</Text>
            ) : (
              mealEntries.map((entry) => (
                <View key={entry.id} style={[styles.foodLine, { borderTopColor: colors.border }]}>
                  <Pressable onPress={() => askRemove(entry)} accessibilityLabel={`حذف ${entry.food.name}`} testID={`remove-${entry.id}`}>
                    <Feather name="x" size={17} color={colors.mutedForeground} />
                  </Pressable>
                  <View style={styles.foodInfo}>
                    <Text numberOfLines={1} style={[styles.foodTitle, { color: colors.foreground }]}>{entry.food.name}</Text>
                    <Text style={[styles.foodMeta, { color: colors.mutedForeground }]}>{entry.grams} {foodAmountUnit(entry.food)} · {entry.calories} سعرة</Text>
                  </View>
                  <View style={[styles.foodDot, { backgroundColor: colors.accent }]}><Feather name="check" size={14} color={colors.accentForeground} /></View>
                </View>
              ))
            )}
          </Card>
        );
      })}
    </Page>
  );
}

const styles = StyleSheet.create({
  topline: { flexDirection: 'row-reverse', alignItems: 'center', gap: 9, marginBottom: 2 },
  brandMark: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  brand: { fontSize: 17, fontWeight: '800' },
  workoutTopShortcut: { marginRight: 'auto', flexDirection: 'row-reverse', alignItems: 'center', gap: 5, paddingVertical: 7, paddingHorizontal: 11, borderRadius: 30 },
  workoutTopShortcutText: { fontSize: 12, fontWeight: '800' },
  calendarCard: { gap: 13, paddingVertical: 14, paddingHorizontal: 12 },
  calendarHeader: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  calendarHeading: { flex: 1, alignItems: 'center', gap: 2 },
  calendarMonth: { fontSize: 13, fontWeight: '800', textAlign: 'center' },
  calendarHint: { fontSize: 10, textAlign: 'center' },
  calendarHeaderActions: { flexDirection: 'row-reverse', alignItems: 'center', gap: 5 },
  calendarArrow: { width: 31, height: 31, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  todayShortcut: { paddingHorizontal: 4, paddingVertical: 6 },
  todayShortcutText: { fontSize: 11, fontWeight: '800' },
  weekRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'flex-start' },
  dayButton: { flex: 1, minWidth: 0, alignItems: 'center', gap: 6 },
  dayPressed: { opacity: 0.65 },
  dayName: { width: '100%', fontSize: 8.5, textAlign: 'center' },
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
  suggestionTitle: { fontSize: 14, fontWeight: '800', textAlign: 'right' },
  suggestionSubtitle: { fontSize: 11, textAlign: 'right' },
  quickActions: { gap: 10 },
  mealsHeader: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', marginTop: 2 },
  mutedText: { fontSize: 12 },
  mealCard: { gap: 12, paddingVertical: 16 },
  mealHeading: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' },
  mealTitle: { fontSize: 16, fontWeight: '800' },
  mealCalories: { fontSize: 12 },
  emptyMeal: { textAlign: 'right', fontSize: 13, paddingVertical: 2 },
  foodLine: { flexDirection: 'row-reverse', alignItems: 'center', gap: 11, borderTopWidth: 1, paddingTop: 12 },
  foodInfo: { flex: 1, alignItems: 'flex-end', gap: 4 },
  foodTitle: { fontSize: 14, fontWeight: '700' },
  foodMeta: { fontSize: 11 },
  foodDot: { width: 28, height: 28, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
