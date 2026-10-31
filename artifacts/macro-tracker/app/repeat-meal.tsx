'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import { Feather } from '@/components/SafeFeather';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActionButton, Card } from '@/components/MacroUI';
import { MealDraftEditor } from '@/components/MealDraftEditor';
import { todayKey, useMacro } from '@/context/MacroContext';
import { useColors } from '@/hooks/useColors';
import { draftFromEntries, formatDateKey, isValidDateKey, type DraftItem } from '@/lib/meal-draft';

export default function RepeatMealScreen() {
  useUiLanguage();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ date?: string; meal?: string }>();
  const sourceDate = typeof params.date === 'string' ? params.date : '';
  const sourceMeal = typeof params.meal === 'string' ? params.meal : '';
  const { entries, addFoods, selectedDiaryDate, setSelectedDiaryDate } = useMacro();

  const [items, setItems] = useState<DraftItem[]>(() =>
    draftFromEntries(entries.filter((entry) => entry.date === sourceDate && entry.meal === sourceMeal)));
  const [mealName, setMealName] = useState(sourceMeal || 'الغداء');
  const [date, setDate] = useState(() => {
    const preferred = selectedDiaryDate !== sourceDate ? selectedDiaryDate : todayKey();
    return isValidDateKey(preferred) && preferred <= todayKey() ? preferred : todayKey();
  });
  const savedRef = useRef(false);
  const topInset = Platform.OS === 'web' ? 67 : insets.top;

  const save = (draft: DraftItem[], name: string, targetDate: string) => {
    if (savedRef.current) return;
    savedRef.current = true;
    addFoods(draft.map(({ food, grams }) => ({ food, grams })), name, targetDate);
    setSelectedDiaryDate(targetDate);
    router.back();
  };

  return (
    <View style={logicalStyle([styles.page, { backgroundColor: colors.background }])}>
      <View style={logicalStyle([styles.header, { paddingTop: topInset + 8 }])}>
        <Pressable onPress={() => router.back()} accessibilityLabel={tx('إغلاق')} testID="close-repeat-meal" style={logicalStyle([styles.close, { backgroundColor: colors.muted }])}>
          <Feather name="x" size={18} color={colors.foreground} />
        </Pressable>
        <View style={logicalStyle(styles.headText)}>
          <Text style={logicalStyle([styles.title, { color: colors.foreground }])}>{tx('كرر الوجبة')}</Text>
          <Text style={logicalStyle([styles.sub, { color: colors.mutedForeground }])}>
            {tx('من ')}{sourceMeal || tx('وجبة')} · {sourceDate ? formatDateKey(sourceDate) : ''}
          </Text>
        </View>
      </View>
      <KeyboardAwareScrollViewCompat
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {items.length === 0 && entries.every((e) => !(e.date === sourceDate && e.meal === sourceMeal)) ? (
          <Card style={logicalStyle(styles.empty)}>
            <Feather name="inbox" size={24} color={colors.primary} />
            <Text style={logicalStyle([styles.emptyText, { color: colors.foreground }])}>{tx('لم نجد أصناف هذه الوجبة في سجلك.')}</Text>
            <ActionButton title={tx('رجوع')} secondary onPress={() => router.back()} />
          </Card>
        ) : (
          <>
            <Text style={logicalStyle([styles.hint, { color: colors.mutedForeground }])}>
              {tx('راجع الكميات، احذف ما لا تريده، واختر اليوم واسم الوجبة. القيم تُحسب من بيانات كل منتج لكل 100 غ أو مل.')}</Text>
            <MealDraftEditor
              items={items}
              onItemsChange={setItems}
              mealName={mealName}
              onMealNameChange={setMealName}
              date={date}
              onDateChange={setDate}
              onSave={save}
              title={tx('الأصناف المكررة')}
              saveLabel={tx('احفظ النسخة')}
              saveTestID="save-repeat-meal"
              emptyHint={tx('أزلت كل الأصناف. ارجع للسجل لاختيار وجبة أخرى.')}
            />
          </>
        )}
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  header: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingBottom: 12 },
  close: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  headText: { flex: 1, alignItems: 'flex-end', gap: 2 },
  title: { fontSize: 24, fontWeight: '800', textAlign: 'right' },
  sub: { fontSize: 12, textAlign: 'right' },
  content: { paddingHorizontal: 16, gap: 14 },
  hint: { fontSize: 12, lineHeight: 19, textAlign: 'right', writingDirection: 'rtl', paddingHorizontal: 4 },
  empty: { alignItems: 'center', gap: 12, paddingVertical: 28 },
  emptyText: { fontSize: 14, textAlign: 'center' },
});
