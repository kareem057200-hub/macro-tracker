'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import { Feather } from '@/components/SafeFeather';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useColors } from '@/hooks/useColors';
import type { FoodProduct, FoodSearchProduct } from '@/lib/foods';

export const MEALS = ['الفطور', 'الغداء', 'العشاء', 'وجبة خفيفة'];
export const MAX_AMOUNT = 100000;
export const MAX_PORTIONS = 1000;
export const MAX_INGREDIENTS = 100;

export type DraftIngredient = { id: string; food: FoodProduct; amountText: string };
export type Form = {
  editingId: string | null;
  name: string;
  notes: string;
  servingsText: string;
  yieldText: string;
  ingredients: DraftIngredient[];
};
export type PickerTab = 'saved' | 'catalog' | 'manual';
export type AddPanel = { recipeId: string; date: string; meal: string; mode: 'servings' | 'grams'; amountText: string };

export const emptyForm = (): Form => ({ editingId: null, name: '', notes: '', servingsText: '', yieldText: '', ingredients: [] });
export const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
export const r1 = (n: number) => Math.round(n * 10) / 10;

export function isComplete(food: FoodSearchProduct): food is FoodProduct {
  return (food as { nutritionComplete?: boolean }).nutritionComplete !== false && typeof (food as FoodProduct).calories === 'number';
}

export function Stat({ label, value, unit }: { label: string; value: number; unit: string }) {
  useUiLanguage();
  const colors = useColors();
  return (
    <View style={logicalStyle(styles.stat)}>
      <Text style={logicalStyle([styles.statValue, { color: colors.foreground }])}>{Math.round(value)}<Text style={logicalStyle([styles.statUnit, { color: colors.mutedForeground }])}> {unit}</Text></Text>
      <Text style={logicalStyle([styles.statLabel, { color: colors.mutedForeground }])}>{label}</Text>
    </View>
  );
}

export function NutritionRow({ title, n }: { title: string; n: { calories: number; protein: number; carbs: number; fat: number } }) {
  useUiLanguage();
  const colors = useColors();
  return (
    <View style={logicalStyle([styles.nutRow, { borderTopColor: colors.border }])}>
      <Text style={logicalStyle([styles.nutTitle, { color: colors.foreground }])}>{title}</Text>
      <View style={logicalStyle(styles.nutVals)}>
        <Stat label={tx('سعرة')} value={n.calories} unit="" />
        <Stat label={tx('بروتين')} value={n.protein} unit={tx('غ')} />
        <Stat label={tx('كارب')} value={n.carbs} unit={tx('غ')} />
        <Stat label={tx('دهون')} value={n.fat} unit={tx('غ')} />
      </View>
    </View>
  );
}

export function Chip({ label, active, onPress, testID }: { label: string; active: boolean; onPress: () => void; testID: string }) {
  useUiLanguage();
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      testID={testID}
      style={logicalStyle([styles.chip, { backgroundColor: active ? colors.primary : colors.card, borderColor: active ? colors.primary : colors.border }])}
    >
      <Text style={logicalStyle([styles.chipText, { color: active ? colors.primaryForeground : colors.foreground }])}>{label}</Text>
    </Pressable>
  );
}

export function IconBtn({ icon, label, onPress, testID, danger }: { icon: 'edit-2' | 'trash-2' | 'x'; label: string; onPress: () => void; testID: string; danger?: boolean }) {
  useUiLanguage();
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      testID={testID}
      hitSlop={4}
      style={logicalStyle(({ pressed }) => [styles.iconBtn, { backgroundColor: colors.muted, opacity: pressed ? 0.7 : 1 }])}
    >
      <Feather name={icon} size={18} color={danger ? colors.destructive : colors.foreground} />
    </Pressable>
  );
}

export const styles = StyleSheet.create({
  topBar: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12 },
  roundBtn: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 27, fontWeight: '800', textAlign: 'right' },
  sub: { fontSize: 13.5, lineHeight: 20, textAlign: 'right', writingDirection: 'rtl' },
  row: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 10 },
  searchBox: { flex: 1, flexDirection: 'row-reverse', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, minHeight: 48 },
  searchInput: { flex: 1, fontSize: 16, textAlign: 'right', writingDirection: 'rtl', paddingVertical: 10 },
  newBtn: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6, height: 48, paddingHorizontal: 16, borderRadius: 16 },
  newBtnText: { fontSize: 15, fontWeight: '800' },
  draftNote: { gap: 10 },
  body: { fontSize: 14.5, lineHeight: 22, textAlign: 'right', writingDirection: 'rtl' },
  meta: { fontSize: 12.5, lineHeight: 19, textAlign: 'right', writingDirection: 'rtl' },
  label: { fontSize: 14.5, fontWeight: '800', textAlign: 'right' },
  err: { fontSize: 12.5, lineHeight: 18, textAlign: 'right', writingDirection: 'rtl' },
  empty: { alignItems: 'center', gap: 12, paddingVertical: 30 },
  emptyIcon: { width: 52, height: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 18, fontWeight: '800' },
  emptyText: { fontSize: 14, lineHeight: 22, textAlign: 'center', maxWidth: 290, writingDirection: 'rtl' },
  recipeCard: { gap: 12 },
  recipeHead: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12 },
  recipeName: { fontSize: 18, fontWeight: '800', textAlign: 'right' },
  kcalPill: { alignItems: 'center', borderRadius: 16, paddingVertical: 8, paddingHorizontal: 12, minWidth: 74 },
  kcalNum: { fontSize: 20, fontWeight: '800' },
  kcalLbl: { fontSize: 11, fontWeight: '700' },
  macroLine: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 14 },
  macroTxt: { fontSize: 13, fontWeight: '700' },
  inlineBox: { borderRadius: 16, padding: 14, gap: 12 },
  chips: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: 22, paddingHorizontal: 14, minHeight: 40, justifyContent: 'center' },
  chipText: { fontSize: 13.5, fontWeight: '700' },
  dangerBtn: { flex: 1, minHeight: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  iconBtn: { width: 50, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  formCard: { gap: 14 },
  sectionHead: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' },
  ingCard: { gap: 10, paddingVertical: 14 },
  ingHead: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  ingName: { fontSize: 15, fontWeight: '700', textAlign: 'right' },
  amountRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  amountInput: { width: 120, minHeight: 48, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, fontSize: 16, textAlign: 'right' },
  unit: { fontSize: 15, fontWeight: '800' },
  nutRow: { borderTopWidth: 1, paddingTop: 12, gap: 8 },
  nutTitle: { fontSize: 14, fontWeight: '800', textAlign: 'right' },
  nutVals: { flexDirection: 'row-reverse', justifyContent: 'space-between' },
  stat: { alignItems: 'center', flex: 1 },
  statValue: { fontSize: 17, fontWeight: '800' },
  statUnit: { fontSize: 12, fontWeight: '600' },
  statLabel: { fontSize: 12 },
  picker: { gap: 12 },
  segment: { flexDirection: 'row-reverse', borderRadius: 14, padding: 4, gap: 4 },
  segItem: { flex: 1, minHeight: 42, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  segText: { fontSize: 13.5, fontWeight: '800' },
  pickRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, borderTopWidth: 1, paddingVertical: 12, minHeight: 56 },
  skeleton: { height: 52, borderRadius: 12, opacity: 0.7 },
  toast: { position: 'absolute', bottom: 48, alignSelf: 'center', paddingHorizontal: 18, paddingVertical: 12, borderRadius: 16, maxWidth: '88%' },
  toastText: { fontSize: 14, fontWeight: '700', textAlign: 'center' },
});
