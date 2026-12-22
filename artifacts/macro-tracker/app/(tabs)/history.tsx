'use no memo';
import { tx, txArray, useUiLanguage, mealLabel, uiLocale , logicalStyle} from '@/lib/i18n';
import { Feather } from '@/components/SafeFeather';
import { AppText as Text } from '@/components/AppTypography';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Card, Heading, Page } from '@/components/MacroUI';
import { MacroDistributionCard } from '@/components/MacroDistributionCard';
import { FavoriteButton } from '@/components/FoodCatalogUI';
import { todayKey, useMacro, type DiaryEntry, type MealName } from '@/context/MacroContext';
import { useFavorites } from '@/context/FavoritesContext';
import { useColors } from '@/hooks/useColors';
import { foodAmountUnit } from '@/lib/foods';

const mealOrder: MealName[] = txArray(['الفطور', 'الغداء', 'العشاء', 'وجبة خفيفة']);

export default function HistoryScreen() {
  useUiLanguage();
  const colors = useColors();
  const { entries } = useMacro();
  const { isFavorite, toggleFavorite } = useFavorites();
  const dayKeys = [...new Set(entries.map((entry) => entry.date))].sort((a, b) => b.localeCompare(a));
  const [expandedDays, setExpandedDays] = useState<Record<string, boolean>>({});

  return (
    <Page>
      <Heading title={tx('سجلّك')} subtitle={tx('تابع وجباتك وأيامك السابقة')} />
      <MacroDistributionCard entries={entries} today={todayKey()} />
      {dayKeys.length === 0 ? (
        <Card style={logicalStyle(styles.empty)}>
          <View style={logicalStyle([styles.emptyIcon, { backgroundColor: colors.accent }])}>
            <Feather name="calendar" size={23} color={colors.accentForeground} />
          </View>
          <Text style={logicalStyle([styles.emptyTitle, { color: colors.foreground }])}>{tx('سجلك يبدأ من هنا')}</Text>
          <Text style={logicalStyle([styles.emptyText, { color: colors.mutedForeground }])}>{tx('أضف أول وجبة، وستجد ملخص أيامك السابقة في هذه الصفحة.')}</Text>
        </Card>
      ) : (
        dayKeys.map((date) => {
          const dayEntries = entries.filter((entry) => entry.date === date);
          const sum = dayEntries.reduce((total, entry) => ({
            calories: total.calories + entry.calories,
            protein: total.protein + entry.protein,
            carbs: total.carbs + entry.carbs,
            fat: total.fat + entry.fat,
          }), { calories: 0, protein: 0, carbs: 0, fat: 0 });
          const dateLabel = new Date(`${date}T12:00:00`).toLocaleDateString(uiLocale(), { weekday: 'long', day: 'numeric', month: 'long' });
          const customMeals = [...new Set(dayEntries.map((entry) => entry.meal))]
            .filter((meal) => !mealOrder.includes(meal));
          const meals = [...mealOrder, ...customMeals]
            .map((meal) => ({
              name: meal,
              items: dayEntries.filter((entry) => entry.meal === meal),
            }))
            .filter((meal) => meal.items.length > 0);
          const isExpanded = Boolean(expandedDays[date]);
          return (
            <Card key={date} style={logicalStyle(styles.dayCard)}>
              <View style={logicalStyle(styles.dayHeader)}>
                <Text style={logicalStyle([styles.dayDate, { color: colors.foreground }])}>{dateLabel}</Text>
                <View style={logicalStyle([styles.dayIcon, { backgroundColor: colors.accent }])}>
                  <Feather name="check" size={16} color={colors.accentForeground} />
                </View>
              </View>
              <View style={logicalStyle([styles.summaryRow, { borderBottomColor: colors.border }])}>
                <Text style={logicalStyle([styles.summaryValue, { color: colors.primary }])}>{Math.round(sum.calories)} {tx(' سعرة')}</Text>
                <Text style={logicalStyle([styles.summaryLabel, { color: colors.mutedForeground }])}>{tx('السعرات')}</Text>
              </View>
              <View style={logicalStyle(styles.macroRow)}>
                <Text style={logicalStyle([styles.macroStat, { color: colors.foreground }])}>{tx('دهون ')}{Math.round(sum.fat)}{tx('غ')}</Text>
                <Text style={logicalStyle([styles.macroStat, { color: colors.foreground }])}>{tx('كربوهيدرات ')}{Math.round(sum.carbs)}{tx('غ')}</Text>
                <Text style={logicalStyle([styles.macroStat, { color: colors.foreground }])}>{tx('بروتين ')}{Math.round(sum.protein)}{tx('غ')}</Text>
              </View>
              <Text style={logicalStyle([styles.itemCount, { color: colors.mutedForeground }])}>
                {dayEntries.length} {dayEntries.length === 1 ? tx('منتج مسجل') : tx('منتجات مسجلة')}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: isExpanded }}
                accessibilityLabel={isExpanded ? tx('إخفاء التفاصيل') : tx('عرض التفاصيل')}
                onPress={() => setExpandedDays((current) => ({ ...current, [date]: !current[date] }))}
                testID={`toggle-history-day-${date}`}
                style={logicalStyle(styles.dayToggle)}
              >
                <Text style={logicalStyle([styles.toggleHint, { color: colors.primary }])}>
                  {isExpanded ? tx('إخفاء التفاصيل') : tx('عرض التفاصيل')}
                </Text>
                <Feather name={isExpanded ? 'chevron-up' : 'chevron-down'} size={16} color={colors.primary} />
              </Pressable>
              {isExpanded ? <View style={logicalStyle(styles.mealList)}>
                {meals.map((meal) => (
                  <View key={meal.name} style={logicalStyle([styles.mealGroup, { borderTopColor: colors.border }])}>
                    <View style={logicalStyle(styles.mealHeading)}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={tx('كرر {0}', mealLabel(meal.name))}
                        onPress={() => router.push({ pathname: '/repeat-meal', params: { date, meal: meal.name } })}
                        testID={`repeat-meal-${date}-${meal.name}`}
                        style={logicalStyle(({ pressed }) => [styles.repeatBtn, { backgroundColor: colors.secondary, opacity: pressed ? 0.7 : 1 }])}
                      >
                        <Feather name="repeat" size={13} color={colors.secondaryForeground} />
                        <Text style={logicalStyle([styles.repeatText, { color: colors.secondaryForeground }])}>{tx('كرر')}</Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={tx('أضف {0} لوصفاتي', mealLabel(meal.name))}
                        onPress={() => router.push({ pathname: '/recipes', params: { fromDate: date, fromMeal: meal.name } })}
                        testID={`save-recipe-${date}-${meal.name}`}
                        style={logicalStyle(({ pressed }) => [
                          styles.repeatBtn,
                          { backgroundColor: colors.muted, paddingHorizontal: 9, opacity: pressed ? 0.7 : 1 },
                        ])}
                      >
                        <Feather name="book-open" size={13} color={colors.primary} />
                      </Pressable>
                      <Text style={logicalStyle([styles.mealCalories, { color: colors.mutedForeground }])}>
                        {meal.items.reduce((total, entry) => total + entry.calories, 0)} {tx(' سعرة')}</Text>
                      <Text style={logicalStyle([styles.mealName, { color: colors.foreground, flex: 1 }])}>{mealLabel(meal.name)}</Text>
                    </View>
                    {meal.items.map((entry) => (
                      <HistoryFoodRow
                        key={entry.id}
                        entry={entry}
                        favorite={isFavorite(entry.food)}
                        onToggleFavorite={() => toggleFavorite(entry.food)}
                      />
                    ))}
                  </View>
                ))}
              </View> : null}
            </Card>
          );
        })
      )}
    </Page>
  );
}

function HistoryFoodRow({
  entry,
  favorite,
  onToggleFavorite,
}: {
  entry: DiaryEntry;
  favorite: boolean;
  onToggleFavorite: () => void;
}) {
  useUiLanguage();
  const colors = useColors();
  return (
    <View style={logicalStyle(styles.foodRow)}>
      <View style={logicalStyle([styles.foodIcon, { backgroundColor: colors.accent }])}>
        <Feather name="check" size={14} color={colors.accentForeground} />
      </View>
      <View style={logicalStyle(styles.foodDetails)}>
        <Text numberOfLines={2} style={logicalStyle([styles.foodName, { color: colors.foreground }])}>
          {entry.food.name}
        </Text>
        {entry.food.brand ? (
          <Text style={logicalStyle([styles.foodBrand, { color: colors.mutedForeground }])}>{entry.food.brand}</Text>
        ) : null}
        <Text style={logicalStyle([styles.foodMacros, { color: colors.mutedForeground }])}>
          {entry.grams} {foodAmountUnit(entry.food)} {tx(' · بروتين ')}{Math.round(entry.protein)} {tx(' · كربوهيدرات ')}{Math.round(entry.carbs)} {tx(' · دهون ')}{Math.round(entry.fat)}
        </Text>
      </View>
      <FavoriteButton
        active={favorite}
        onPress={onToggleFavorite}
        size={28}
        testID={`favorite-history-${entry.id}`}
      />
      <Text style={logicalStyle([styles.foodCalories, { color: colors.primary }])}>{entry.calories} {tx(' سعرة')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', gap: 10, paddingVertical: 34, marginTop: 12 },
  emptyIcon: { width: 54, height: 54, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 17, fontWeight: '800', textAlign: 'center' },
  emptyText: { textAlign: 'center', writingDirection: 'rtl', fontSize: 13, lineHeight: 21, maxWidth: 260 },
  dayCard: { gap: 15, padding: 19 },
  dayHeader: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' },
  dayDate: { fontSize: 16, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  dayIcon: { width: 32, height: 32, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  summaryRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 14, borderBottomWidth: 1 },
  summaryValue: { fontSize: 18, fontWeight: '800' },
  summaryLabel: { fontSize: 12 },
  macroRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', gap: 4 },
  macroStat: { fontSize: 11, fontWeight: '600', textAlign: 'right', writingDirection: 'rtl' },
  itemCount: { textAlign: 'right', fontSize: 11 },
  dayToggle: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 5, minHeight: 32 },
  toggleHint: { fontSize: 11, fontWeight: '700' },
  mealList: { gap: 12 },
  mealGroup: { borderTopWidth: 1, paddingTop: 13, gap: 10 },
  mealHeading: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  repeatBtn: { flexDirection: 'row-reverse', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 14, minHeight: 34 },
  repeatText: { fontSize: 12, fontWeight: '800' },
  mealName: { fontSize: 13, fontWeight: '800', textAlign: 'right' },
  mealCalories: { fontSize: 10 },
  foodRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 9 },
  foodIcon: { width: 28, height: 28, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  foodDetails: { flex: 1, alignItems: 'flex-end', gap: 3 },
  foodName: { fontSize: 12, fontWeight: '700', textAlign: 'right', writingDirection: 'rtl' },
  foodBrand: { fontSize: 10, textAlign: 'right' },
  foodMacros: { fontSize: 9, textAlign: 'right', writingDirection: 'rtl' },
  foodCalories: { fontSize: 10, fontWeight: '800', textAlign: 'left' },
});
