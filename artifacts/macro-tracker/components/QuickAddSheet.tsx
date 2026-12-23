import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Feather } from '@/components/SafeFeather';
import { AppText as Text } from '@/components/AppTypography';
import { useColors } from '@/hooks/useColors';
import { useMacro, todayKey, type MealName } from '@/context/MacroContext';
import { logicalStyle, mealLabel, tx, txArray, uiLocale, useUiLanguage } from '@/lib/i18n';
import { previousMealDays } from '@/lib/repeat-meal-options';

const MEAL_ORDER: MealName[] = txArray(['الفطور', 'الغداء', 'العشاء', 'وجبة خفيفة']);

type QuickAddSheetProps = {
  visible: boolean;
  onClose: () => void;
};

type TileProps = {
  icon: React.ComponentProps<typeof Feather>['name'];
  title: string;
  subtitle: string;
  aiBadge?: boolean;
  newBadge?: boolean;
  onPress: () => void;
  testID: string;
};

function SheetTile({
  icon,
  title,
  subtitle,
  aiBadge,
  newBadge,
  onPress,
  testID,
}: TileProps) {
  const colors = useColors();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      testID={testID}
      onPress={onPress}
      style={logicalStyle(({ pressed }) => [
        styles.squareTile,
        {
          backgroundColor: colors.secondary,
          borderColor: colors.border,
          opacity: pressed ? 0.78 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
      ])}
    >
      {aiBadge ? (
        <View
          style={logicalStyle([
            styles.aiBadge,
            { backgroundColor: colors.accent, borderColor: colors.border },
          ])}
        >
          <Feather name="zap" size={10} color={colors.accentForeground} />
        </View>
      ) : null}

      {newBadge ? (
        <View
          style={logicalStyle([
            styles.newBadge,
            { backgroundColor: colors.primary },
          ])}
        >
          <Text
            style={logicalStyle([
              styles.newBadgeText,
              { color: colors.primaryForeground },
            ])}
          >
            {tx('جديد')}
          </Text>
        </View>
      ) : null}

      <View
        style={logicalStyle([
          styles.iconCircle,
          { backgroundColor: colors.card, borderColor: colors.border },
        ])}
      >
        <Feather name={icon} size={21} color={colors.primary} />
      </View>

      <View style={logicalStyle(styles.squareCopy)}>
        <Text
          numberOfLines={1}
          style={logicalStyle([
            styles.tileTitle,
            styles.textCenter,
            { color: colors.foreground },
          ])}
        >
          {title}
        </Text>
        <Text
          numberOfLines={2}
          style={logicalStyle([
            styles.tileSubtitle,
            styles.textCenter,
            { color: colors.mutedForeground },
          ])}
        >
          {subtitle}
        </Text>
      </View>
    </Pressable>
  );
}

export function QuickAddSheet({ visible, onClose }: QuickAddSheetProps) {
  useUiLanguage();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [repeatPickerVisible, setRepeatPickerVisible] = useState(false);

  const navigate = (action: () => void) => {
    Haptics.selectionAsync().catch(() => {});
    onClose();
    requestAnimationFrame(action);
  };

  return (
    <>
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={logicalStyle(styles.overlay)}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tx('إغلاق قائمة الإضافة السريعة')}
          style={logicalStyle(styles.backdrop)}
          onPress={onClose}
        />

        <View
          style={logicalStyle([
            styles.sheet,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              paddingBottom: Math.max(insets.bottom + 14, 24),
            },
          ])}
        >
          <View
            style={logicalStyle([
              styles.handle,
              { backgroundColor: colors.border },
            ])}
          />

          <View style={logicalStyle(styles.headerRow)}>
            <Text
              style={logicalStyle([
                styles.sectionTitle,
                { color: colors.foreground },
              ])}
            >
              {tx('سجّل وجبة جديدة')}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tx('إغلاق')}
              onPress={onClose}
              hitSlop={10}
              testID="quick-add-close"
              style={logicalStyle([
                styles.closeButton,
                { backgroundColor: colors.muted },
              ])}
            >
              <Feather name="x" size={18} color={colors.foreground} />
            </Pressable>
          </View>

          <View style={logicalStyle(styles.rowThree)}>
            <SheetTile
              icon="camera"
              title={tx('صورة')}
              subtitle={tx('صوّر وجبتك')}
              aiBadge
              testID="quick-add-photo"
              onPress={() =>
                navigate(() =>
                  router.push({
                    pathname: '/quick-food',
                    params: { mode: 'photo' },
                  }),
                )
              }
            />
            <SheetTile
              icon="mic"
              title={tx('صوت')}
              subtitle={tx('صف وجبتك')}
              aiBadge
              testID="quick-add-voice"
              onPress={() =>
                navigate(() =>
                  router.push({
                    pathname: '/quick-food',
                    params: { mode: 'voice' },
                  }),
                )
              }
            />
            <SheetTile
              icon="edit-3"
              title={tx('نص')}
              subtitle={tx('اكتب وجبتك')}
              aiBadge
              testID="quick-add-text"
              onPress={() =>
                navigate(() =>
                  router.push({
                    pathname: '/quick-food',
                    params: { mode: 'text' },
                  }),
                )
              }
            />
          </View>

          <View style={logicalStyle(styles.rowThree)}>
            <SheetTile
              icon="maximize"
              title={tx('باركود')}
              subtitle={tx('للمنتجات المعلبة')}
              testID="quick-add-barcode"
              onPress={() => navigate(() => router.push('/scan'))}
            />
            <SheetTile
              icon="search"
              title={tx('منتجات')}
              subtitle={tx('ابحث في البقالة')}
              newBadge
              testID="quick-add-search"
              onPress={() => navigate(() => router.push('/(tabs)/search'))}
            />
            <SheetTile
              icon="shopping-bag"
              title={tx('مطاعم')}
              subtitle={tx('وجبات ومطاعم')}
              testID="quick-add-restaurants"
              onPress={() => navigate(() =>
                router.push({ pathname: '/(tabs)/search', params: { view: 'restaurants' } }),
              )}
            />
          </View>

          <Text
            style={logicalStyle([
              styles.collectionTitle,
              { color: colors.foreground },
            ])}
          >
            {tx('من مجموعتك')}
          </Text>

          <View style={logicalStyle(styles.rowThree)}>
            <SheetTile
              icon="heart"
              title={tx('منتجاتي')}
              subtitle={tx('المنتجات المحفوظة')}
              testID="quick-add-favorites"
              onPress={() =>
                navigate(() =>
                  router.push({
                    pathname: '/(tabs)/search',
                    params: { view: 'favorites', solo: '1' },
                  }),
                )
              }
            />
            <SheetTile
              icon="book-open"
              title={tx('وجباتي')}
              subtitle={tx('وصفات محفوظة')}
              testID="quick-add-recipes"
              onPress={() => navigate(() => router.push('/recipes'))}
            />
            <SheetTile
              icon="repeat"
              title={tx('تكرار سابق')}
              subtitle={tx('اختر يومًا ووجبة')}
              testID="quick-add-repeat-meal"
              onPress={() => setRepeatPickerVisible(true)}
            />
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tx('تعرف القيم الغذائية؟ أدخلها يدوياً')}
            testID="quick-add-manual"
            onPress={() => navigate(() => router.push('/manual-food'))}
            style={logicalStyle(({ pressed }) => [
              styles.manualLink,
              {
                borderColor: colors.border,
                backgroundColor: colors.background,
                opacity: pressed ? 0.72 : 1,
              },
            ])}
          >
            <Text
              style={logicalStyle([
                styles.manualLinkMuted,
                { color: colors.mutedForeground },
              ])}
            >
              {tx('تعرف القيم الغذائية؟ ')}
              <Text
                style={logicalStyle([
                  styles.manualLinkStrong,
                  { color: colors.primary },
                ])}
              >
                {tx('أدخلها يدوياً')}
              </Text>
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
    <RepeatMealPicker
      visible={repeatPickerVisible}
      onClose={() => setRepeatPickerVisible(false)}
      onSelect={(date, meal) => {
        setRepeatPickerVisible(false);
        navigate(() => router.push({ pathname: '/repeat-meal', params: { date, meal } }));
      }}
    />
    </>
  );
}

function RepeatMealPicker({
  visible,
  onClose,
  onSelect,
}: {
  visible: boolean;
  onClose: () => void;
  onSelect: (date: string, meal: MealName) => void;
}) {
  useUiLanguage();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { entries } = useMacro();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const today = todayKey();

  const previousDays = useMemo(() => {
    return previousMealDays(entries, today).map(({ date, entries: dayEntries }) => ({ date, dayEntries }));
  }, [entries, today]);

  const selectedMeals = useMemo(() => {
    if (!selectedDate) return [];
    const dayEntries = previousDays.find((day) => day.date === selectedDate)?.dayEntries ?? [];
    const customMeals = [...new Set(dayEntries.map((entry) => entry.meal))]
      .filter((meal) => !MEAL_ORDER.includes(meal));
    return [...MEAL_ORDER, ...customMeals]
      .map((meal) => {
        const items = dayEntries.filter((entry) => entry.meal === meal);
        return {
          name: meal,
          items,
          calories: Math.round(items.reduce((sum, entry) => sum + entry.calories, 0)),
          protein: Math.round(items.reduce((sum, entry) => sum + entry.protein, 0)),
        };
      })
      .filter((meal) => meal.items.length > 0);
  }, [previousDays, selectedDate]);

  const resetAndClose = () => {
    setSelectedDate(null);
    onClose();
  };

  const formatDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString(uiLocale(), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const back = () => setSelectedDate(null);

  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={selectedDate ? back : resetAndClose}>
      <View style={logicalStyle(styles.overlay)}>
        <Pressable style={logicalStyle(styles.backdrop)} onPress={resetAndClose} accessibilityLabel={tx('إغلاق')} />
        <View style={logicalStyle([
          styles.sheet,
          { backgroundColor: colors.card, borderColor: colors.border, paddingBottom: Math.max(insets.bottom + 14, 24) },
        ])}>
          <View style={logicalStyle([styles.handle, { backgroundColor: colors.border }])} />
          <View style={logicalStyle(styles.headerRow)}>
            {selectedDate ? (
              <Pressable accessibilityRole="button" accessibilityLabel={tx('رجوع')} onPress={back} testID="quick-add-repeat-back"
                style={logicalStyle([styles.closeButton, { backgroundColor: colors.muted }])}>
                <Feather name="arrow-right" size={18} color={colors.foreground} />
              </Pressable>
            ) : null}
            <Text style={logicalStyle([styles.sectionTitle, { color: colors.foreground, flex: 1 }])}>
              {selectedDate ? formatDate(selectedDate) : tx('اختر يومًا سابقًا')}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel={tx('إغلاق')} onPress={resetAndClose} testID="quick-add-repeat-close"
              style={logicalStyle([styles.closeButton, { backgroundColor: colors.muted }])}>
              <Feather name="x" size={18} color={colors.foreground} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.repeatList} showsVerticalScrollIndicator={false}>
            {!selectedDate ? (
              previousDays.length === 0 ? (
                <Text style={logicalStyle([styles.repeatEmpty, { color: colors.mutedForeground }])}>
                  {tx('لا توجد وجبات مسجلة في الأيام السابقة.')}
                </Text>
              ) : previousDays.map(({ date, dayEntries }) => (
                <Pressable key={date} accessibilityRole="button" testID={`quick-add-repeat-day-${date}`}
                  onPress={() => setSelectedDate(date)}
                  style={logicalStyle(({ pressed }) => [styles.repeatRow, { backgroundColor: colors.secondary, borderColor: colors.border, opacity: pressed ? 0.75 : 1 }])}>
                  <View style={logicalStyle(styles.repeatCopy)}>
                    <Text style={logicalStyle([styles.repeatTitle, { color: colors.foreground }])}>{formatDate(date)}</Text>
                    <Text style={logicalStyle([styles.repeatSubtitle, { color: colors.mutedForeground }])}>
                      {tx('{0} عناصر مسجلة', dayEntries.length)}
                    </Text>
                  </View>
                  <Feather name="chevron-left" size={18} color={colors.mutedForeground} />
                </Pressable>
              ))
            ) : selectedMeals.map((meal) => (
              <Pressable key={meal.name} accessibilityRole="button" accessibilityLabel={tx('كرر {0}', mealLabel(meal.name))}
                testID={`quick-add-repeat-meal-${meal.name}`} onPress={() => {
                  const date = selectedDate;
                  setSelectedDate(null);
                  if (date) onSelect(date, meal.name);
                }}
                style={logicalStyle(({ pressed }) => [styles.repeatRow, { backgroundColor: colors.secondary, borderColor: colors.border, opacity: pressed ? 0.75 : 1 }])}>
                <View style={logicalStyle(styles.repeatCopy)}>
                  <Text style={logicalStyle([styles.repeatTitle, { color: colors.foreground }])}>{mealLabel(meal.name)}</Text>
                  <Text style={logicalStyle([styles.repeatSubtitle, { color: colors.mutedForeground }])}>
                    {tx('{0} عناصر · بروتين {1} غ', meal.items.length, meal.protein)}
                  </Text>
                </View>
                <Text style={logicalStyle([styles.repeatCalories, { color: colors.primary }])}>{meal.calories} {tx('سعرة')}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(15, 23, 18, 0.48)',
  },
  backdrop: {
    flex: 1,
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 10,
    gap: 12,
  },
  handle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 4,
  },
  headerRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'right',
  },
  collectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'right',
    marginTop: 4,
  },
  closeButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowThree: {
    flexDirection: 'row-reverse',
    gap: 9,
  },
  squareTile: {
    flex: 1,
    minHeight: 108,
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 13,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    position: 'relative',
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  squareCopy: {
    alignItems: 'center',
    gap: 2,
  },
  tileTitle: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  tileSubtitle: {
    fontSize: 11,
    lineHeight: 15,
  },
  textCenter: {
    textAlign: 'center',
  },
  aiBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newBadge: {
    position: 'absolute',
    top: -6,
    left: 10,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 9,
    zIndex: 2,
  },
  newBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  manualLink: {
    marginTop: 4,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  manualLinkMuted: {
    fontSize: 13,
    textAlign: 'center',
  },
  manualLinkStrong: {
    fontSize: 13,
    fontWeight: '800',
  },
  repeatList: { gap: 9, paddingBottom: 4 },
  repeatEmpty: { textAlign: 'center', fontSize: 13, paddingVertical: 24 },
  repeatRow: { minHeight: 64, borderRadius: 16, borderWidth: 1, paddingVertical: 12, paddingHorizontal: 14, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  repeatCopy: { flex: 1, alignItems: 'flex-end', gap: 3 },
  repeatTitle: { fontSize: 14, fontWeight: '800', textAlign: 'right' },
  repeatSubtitle: { fontSize: 11, textAlign: 'right' },
  repeatCalories: { fontSize: 12, fontWeight: '800' },
});
