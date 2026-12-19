'use no memo';
import { tx, useUiLanguage, mealLabel , logicalStyle} from '@/lib/i18n';
import { Feather } from '@/components/SafeFeather';
import * as Haptics from 'expo-haptics';
import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ActionButton, Card, SmallTag } from '@/components/MacroUI';
import { ProductImage } from '@/components/FoodCatalogUI';
import { todayKey } from '@/context/MacroContext';
import { useColors } from '@/hooks/useColors';
import { useRamadanMode } from '@/context/RamadanModeContext';
import { orderedMealNames } from '@/lib/ramadan-mode';
import { foodAmountUnit } from '@/lib/foods';
import {
  formatDateKey,
  isValidDateKey,
  macrosFor,
  shiftDateKey,
  sumDraft,
  type DraftItem,
} from '@/lib/meal-draft';

export function DateStepper({
  date,
  onChange,
  testIDPrefix = 'draft-date',
}: {
  date: string;
  onChange: (date: string) => void;
  testIDPrefix?: string;
}) {
  useUiLanguage();
  const colors = useColors();
  const text = date;
  const today = todayKey();
  const valid = isValidDateKey(text);
  const isFuture = valid && text > today;
  const commit = (value: string) => {
    onChange(value);
  };
  return (
    <View style={logicalStyle(styles.dateWrap)}>
      <View style={logicalStyle(styles.dateRow)}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tx('اليوم السابق')}
          onPress={() => commit(shiftDateKey(isValidDateKey(date) ? date : today, -1))}
          style={logicalStyle([styles.dateArrow, { backgroundColor: colors.muted }])}
          testID={`${testIDPrefix}-prev`}
        >
          <Feather name="chevron-right" size={18} color={colors.foreground} />
        </Pressable>
        <View style={logicalStyle(styles.dateCenter)}>
          <Text style={logicalStyle([styles.dateLabel, { color: colors.foreground }])}>{formatDateKey(date)}</Text>
          <Text style={logicalStyle([styles.dateHint, { color: date === today ? colors.primary : colors.mutedForeground }])}>
            {date === today ? tx('اليوم') : isFuture ? tx('يوم قادم') : tx('يوم سابق')}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tx('اليوم التالي')}
          onPress={() => commit(shiftDateKey(isValidDateKey(date) ? date : today, 1))}
          style={logicalStyle([styles.dateArrow, { backgroundColor: colors.muted }])}
          testID={`${testIDPrefix}-next`}
        >
          <Feather name="chevron-left" size={18} color={colors.foreground} />
        </Pressable>
      </View>
      <TextInput
        value={text}
        onChangeText={commit}
        placeholder="YYYY-MM-DD"
        placeholderTextColor={colors.mutedForeground}
        autoCapitalize="none"
        maxLength={10}
        accessibilityLabel={tx('تاريخ الوجبة')}
        testID={`${testIDPrefix}-input`}
        style={logicalStyle([styles.dateInput, { color: colors.foreground, backgroundColor: colors.background, borderColor: valid ? colors.border : colors.destructive }])}
      />
      {!valid ? (
        <Text style={logicalStyle([styles.error, { color: colors.destructive }])}>
          {tx('اكتب تاريخًا صحيحًا بصيغة 2025-01-31.')}
        </Text>
      ) : null}
    </View>
  );
}

function QuantityRow({
  item,
  onChange,
  onRemove,
}: {
  item: DraftItem;
  onChange: (grams: number) => void;
  onRemove: () => void;
}) {
  useUiLanguage();
  const colors = useColors();
  const [text, setText] = useState(Number.isFinite(item.grams) ? String(item.grams) : '');
  const amount = Number(text.replace(',', '.'));
  const valid = Number.isFinite(amount) && amount > 0 && amount <= 5000;
  const macros = valid ? macrosFor(item.food, amount) : null;
  const unit = foodAmountUnit(item.food);
  return (
    <View style={logicalStyle([styles.itemRow, { borderTopColor: colors.border }])}>
      <ProductImage uri={item.food.image} size={44} radius={12} />
      <View style={logicalStyle(styles.itemInfo)}>
        <Text numberOfLines={1} style={logicalStyle([styles.itemName, { color: colors.foreground }])}>{item.food.name}</Text>
        <Text style={logicalStyle([styles.itemMeta, { color: valid ? colors.mutedForeground : colors.destructive }])}>
          {macros
            ? tx('{0} سعرة · ب {1} · ك {2} · د {3}', macros.calories, macros.protein, macros.carbs, macros.fat)
            : tx('أدخل كمية أكبر من صفر')}
        </Text>
      </View>
      <View style={logicalStyle([styles.qtyBox, { borderColor: valid ? colors.border : colors.destructive, backgroundColor: colors.background }])}>
        <TextInput
          value={text}
          onChangeText={(value) => {
            setText(value);
            const parsed = Number(value.replace(',', '.'));
            onChange(Number.isFinite(parsed) && parsed > 0 && parsed <= 5000 ? parsed : NaN);
          }}
          keyboardType="decimal-pad"
          accessibilityLabel={tx('كمية {0}', item.food.name)}
          testID={`draft-qty-${item.id}`}
          style={logicalStyle([styles.qtyInput, { color: colors.foreground }])}
        />
        <Text style={logicalStyle([styles.qtyUnit, { color: colors.mutedForeground }])}>{unit}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tx('إزالة {0}', item.food.name)}
        hitSlop={8}
        onPress={onRemove}
        testID={`remove-draft-${item.id}`}
        style={logicalStyle(styles.removeBtn)}
      >
        <Feather name="x" size={17} color={colors.mutedForeground} />
      </Pressable>
    </View>
  );
}

/**
 * Shared multi-item meal editor used by the catalog and repeat-meal flows.
 * The parent owns items/meal/date; this component owns the double-save guard.
 */
export function MealDraftEditor({
  items,
  onItemsChange,
  mealName,
  onMealNameChange,
  date,
  onDateChange,
  onSave,
  saveLabel = tx('احفظ الوجبة'),
  saveTestID = 'save-draft-meal',
  title,
  emptyHint = tx('اختر منتجًا من الكتالوج وحدد الكمية لإضافته هنا.'),
}: {
  items: DraftItem[];
  onItemsChange: (items: DraftItem[]) => void;
  mealName: string;
  onMealNameChange: (name: string) => void;
  date: string;
  onDateChange: (date: string) => void;
  onSave: (items: DraftItem[], mealName: string, date: string) => void | Promise<void>;
  saveLabel?: string;
  saveTestID?: string;
  title?: string;
  emptyHint?: string;
}) {
  useUiLanguage();
  const colors = useColors();
  const { enabled: ramadanMode } = useRamadanMode();
  const mealOptions = orderedMealNames(ramadanMode);
  const savingRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const validItems = items.filter((item) => Number.isFinite(item.grams) && item.grams > 0);
  const totals = sumDraft(validItems);
  const hasInvalid = validItems.length !== items.length;
  const cleanName = mealName.trim();
  const dateOk = isValidDateKey(date);
  const canSave = items.length > 0 && !hasInvalid && cleanName.length > 0 && dateOk && !saving;

  const save = async () => {
    if (savingRef.current) return;
    if (!canSave) {
      setError(!cleanName ? tx('اكتب اسم الوجبة.') : hasInvalid ? tx('صحّح الكميات المظللة بالأحمر.') : tx('راجع التاريخ.'));
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setError('');
    try {
      await onSave(items, cleanName, date);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch {
      setError(tx('تعذر الحفظ. حاول مرة أخرى.'));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <Card style={logicalStyle(styles.card)}>
      <View style={logicalStyle(styles.head)}>
        <View style={logicalStyle([styles.headIcon, { backgroundColor: colors.accent }])}>
          <Feather name="layers" size={17} color={colors.accentForeground} />
        </View>
        <View style={logicalStyle(styles.headText)}>
          <Text style={logicalStyle([styles.title, { color: colors.foreground }])}>{title ?? (cleanName || tx('وجبة جديدة'))}</Text>
          <Text style={logicalStyle([styles.sub, { color: colors.mutedForeground }])}>
            {items.length} {items.length === 1 ? tx('صنف') : tx('أصناف')} · {formatDateKey(date)}
          </Text>
        </View>
      </View>

      <View style={logicalStyle(styles.block)}>
        <Text style={logicalStyle([styles.label, { color: colors.foreground }])}>{tx('اسم الوجبة')}</Text>
        <TextInput
          value={mealName}
          onChangeText={onMealNameChange}
          maxLength={32}
          placeholder={tx('مثال: غداء العمل')}
          placeholderTextColor={colors.mutedForeground}
          testID="meal-name-input"
          style={logicalStyle([styles.nameInput, { color: colors.foreground, backgroundColor: colors.background, borderColor: cleanName ? colors.border : colors.destructive }])}
        />
        <View style={logicalStyle(styles.chips)}>
          {mealOptions.map((option) => (
            <Pressable key={option} onPress={() => onMealNameChange(option)} testID={`meal-name-${option}`}>
              <SmallTag label={mealLabel(option)} active={mealName === option} />
            </Pressable>
          ))}
        </View>
      </View>

      <View style={logicalStyle(styles.block)}>
        <Text style={logicalStyle([styles.label, { color: colors.foreground }])}>{tx('اليوم')}</Text>
        <DateStepper date={date} onChange={onDateChange} />
      </View>

      {items.length === 0 ? (
        <Text style={logicalStyle([styles.empty, { color: colors.mutedForeground }])}>{emptyHint}</Text>
      ) : (
        <View>
          {items.map((item) => (
            <QuantityRow
              key={item.id}
              item={item}
              onChange={(grams) => onItemsChange(items.map((current) => current.id === item.id ? { ...current, grams } : current))}
              onRemove={() => onItemsChange(items.filter((current) => current.id !== item.id))}
            />
          ))}
        </View>
      )}

      {items.length > 0 ? (
        <View style={logicalStyle([styles.totals, { backgroundColor: colors.secondary }])} testID="draft-totals">
          <View style={logicalStyle(styles.totalCell)}>
            <Text style={logicalStyle([styles.totalValue, { color: colors.primary }])}>{totals.calories}</Text>
            <Text style={logicalStyle([styles.totalLabel, { color: colors.secondaryForeground }])}>{tx('سعرة')}</Text>
          </View>
          <View style={logicalStyle(styles.totalCell)}>
            <Text style={logicalStyle([styles.totalValue, { color: colors.protein }])}>{Math.round(totals.protein * 10) / 10}</Text>
            <Text style={logicalStyle([styles.totalLabel, { color: colors.secondaryForeground }])}>{tx('بروتين غ')}</Text>
          </View>
          <View style={logicalStyle(styles.totalCell)}>
            <Text style={logicalStyle([styles.totalValue, { color: colors.carbs }])}>{Math.round(totals.carbs * 10) / 10}</Text>
            <Text style={logicalStyle([styles.totalLabel, { color: colors.secondaryForeground }])}>{tx('كارب غ')}</Text>
          </View>
          <View style={logicalStyle(styles.totalCell)}>
            <Text style={logicalStyle([styles.totalValue, { color: colors.fat }])}>{Math.round(totals.fat * 10) / 10}</Text>
            <Text style={logicalStyle([styles.totalLabel, { color: colors.secondaryForeground }])}>{tx('دهون غ')}</Text>
          </View>
        </View>
      ) : null}

      {error ? <Text style={logicalStyle([styles.error, { color: colors.destructive }])}>{error}</Text> : null}
      <ActionButton
        title={items.length > 0 ? `${saveLabel} · ${items.length}` : saveLabel}
        onPress={() => void save()}
        loading={saving}
        disabled={!canSave}
        icon={<Feather name="check" size={17} color={colors.primaryForeground} />}
        testID={saveTestID}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 14 },
  head: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  headIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  headText: { flex: 1, alignItems: 'flex-end', gap: 2 },
  title: { fontSize: 17, fontWeight: '800', textAlign: 'right' },
  sub: { fontSize: 12, textAlign: 'right' },
  block: { gap: 8 },
  label: { fontSize: 13, fontWeight: '700', textAlign: 'right' },
  nameInput: { minHeight: 46, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, fontSize: 15, textAlign: 'right', writingDirection: 'rtl' },
  chips: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6 },
  dateWrap: { gap: 8 },
  dateRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  dateArrow: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  dateCenter: { flex: 1, alignItems: 'center', gap: 2 },
  dateLabel: { fontSize: 14, fontWeight: '800', textAlign: 'center' },
  dateHint: { fontSize: 11, fontWeight: '700' },
  dateInput: { minHeight: 42, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, fontSize: 14, textAlign: 'center' },
  empty: { fontSize: 13, lineHeight: 20, textAlign: 'right', writingDirection: 'rtl' },
  itemRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 9, borderTopWidth: 1, paddingVertical: 10 },
  itemInfo: { flex: 1, alignItems: 'flex-end', gap: 3, minWidth: 0 },
  itemName: { fontSize: 13, fontWeight: '700', textAlign: 'right' },
  itemMeta: { fontSize: 11, textAlign: 'right' },
  qtyBox: { flexDirection: 'row-reverse', alignItems: 'center', borderWidth: 1, borderRadius: 12, paddingHorizontal: 8, minHeight: 42 },
  qtyInput: { width: 52, fontSize: 15, fontWeight: '700', textAlign: 'center', paddingVertical: 6 },
  qtyUnit: { fontSize: 11 },
  removeBtn: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  totals: { flexDirection: 'row-reverse', borderRadius: 16, paddingVertical: 12 },
  totalCell: { flex: 1, alignItems: 'center', gap: 2 },
  totalValue: { fontSize: 17, fontWeight: '800' },
  totalLabel: { fontSize: 10 },
  error: { fontSize: 12, textAlign: 'right', writingDirection: 'rtl' },
});
