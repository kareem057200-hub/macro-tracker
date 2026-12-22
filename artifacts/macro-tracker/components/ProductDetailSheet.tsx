'use no memo';
import { tx, useUiLanguage, mealLabel , logicalStyle} from '@/lib/i18n';
import { Feather } from '@/components/SafeFeather';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Linking, Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActionButton } from '@/components/MacroUI';
import { AppText as Text } from '@/components/AppTypography';
import { FoodCorrectionForm } from '@/components/FoodCorrectionForm';
import { DateStepper } from '@/components/MealDraftEditor';
import {
  ConfidenceBadge,
  FavoriteButton,
  ProductImage,
  basisLabel,
  foodMarketLabel,
  foodOriginLabel,
  foodSourceLabel,
} from '@/components/FoodCatalogUI';
import { useColors } from '@/hooks/useColors';
import { useRamadanMode } from '@/context/RamadanModeContext';
import { orderedMealNames } from '@/lib/ramadan-mode';
import { defaultFoodAmount, foodAmountUnit, type FoodProduct, type FoodSearchProduct } from '@/lib/foods';
import { isValidDateKey, macrosFor } from '@/lib/meal-draft';
import { parseDecimalInput } from '@/lib/number-input';
import { rateProductNutrition } from '@/lib/product-nutrition-rating';

type DiaryTarget = {
  date: string;
  meal: string;
  onDateChange: (date: string) => void;
  onMealChange: (meal: string) => void;
};

const QUICK_AMOUNTS = [30, 50, 100, 150, 200, 250];

export function ProductDetailSheet({
  food,
  favorite,
  initialGrams,
  onToggleFavorite,
  onClose,
  onAdd,
  diaryTarget,
  error,
}: {
  food: FoodSearchProduct | null;
  favorite: boolean;
  initialGrams?: number;
  onToggleFavorite: () => void;
  onClose: () => void;
  onAdd: (food: FoodProduct, grams: number) => void;
  diaryTarget?: DiaryTarget;
  error?: string;
}) {
  useUiLanguage();
  return (
    <Modal visible={!!food} animationType="slide" transparent onRequestClose={onClose}>
      {food ? (
        <SheetBody
          key={food.id}
          food={food}
          favorite={favorite}
          initialGrams={initialGrams}
          onToggleFavorite={onToggleFavorite}
          onClose={onClose}
          onAdd={onAdd}
          diaryTarget={diaryTarget}
          error={error}
        />
      ) : null}
    </Modal>
  );
}

function SheetBody({
  food,
  favorite,
  initialGrams,
  onToggleFavorite,
  onClose,
  onAdd,
  diaryTarget,
  error,
}: {
  food: FoodSearchProduct;
  favorite: boolean;
  initialGrams?: number;
  onToggleFavorite: () => void;
  onClose: () => void;
  onAdd: (food: FoodProduct, grams: number) => void;
  diaryTarget?: DiaryTarget;
  error?: string;
}) {
  useUiLanguage();
  const colors = useColors();
  const { enabled: ramadanMode } = useRamadanMode();
  const mealOptions = orderedMealNames(ramadanMode);
  const insets = useSafeAreaInsets();
  const [text, setText] = useState(String(initialGrams ?? defaultFoodAmount(food)));
  const amount = parseDecimalInput(text) ?? NaN;
  const valid = Number.isFinite(amount) && amount > 0 && amount <= 5000;
  const targetValid = !diaryTarget || (isValidDateKey(diaryTarget.date) && !!diaryTarget.meal.trim());
  const complete = food.nutritionComplete !== false;
  const unit = foodAmountUnit(complete ? food : {});
  const quickAmounts = 'nutritionBasis' in food && food.nutritionBasis === 'serving'
    ? [0.5, 1, 2]
    : QUICK_AMOUNTS;
  const scaled = complete && valid ? macrosFor(food, amount) : null;
  const market = foodMarketLabel(food);
  const origin = foodOriginLabel(food);
  const sourceUrl = food.sourceUrl && (
    food.sourceUrl.startsWith('https://')
    || /^http:\/\/dp\.dominos\.sa\//i.test(food.sourceUrl)
  ) ? food.sourceUrl : undefined;
  const nutritionRating = food.barcode && complete ? rateProductNutrition(food) : null;
  const ratingLabel = nutritionRating?.level === 'positive'
    ? tx('خيار جيد بحسب البيانات المتاحة')
    : nutritionRating?.level === 'caution'
      ? tx('انتبه للمستوى المسجل')
      : tx('مناسب باعتدال');
  const ratingColor = nutritionRating?.level === 'positive'
    ? colors.protein
    : nutritionRating?.level === 'caution'
      ? colors.fat
      : colors.secondaryForeground;

  const rows: { label: string; per100: string; scaled: string; tint: string }[] = complete
    ? [
        { label: tx('السعرات'), per100: `${food.calories}`, scaled: scaled ? `${scaled.calories}` : '—', tint: colors.primary },
        { label: tx('بروتين'), per100: tx('{0} غ', food.protein), scaled: scaled ? tx('{0} غ', scaled.protein) : '—', tint: colors.protein },
        { label: tx('كربوهيدرات'), per100: tx('{0} غ', food.carbs), scaled: scaled ? tx('{0} غ', scaled.carbs) : '—', tint: colors.carbs },
        { label: tx('دهون'), per100: tx('{0} غ', food.fat), scaled: scaled ? tx('{0} غ', scaled.fat) : '—', tint: colors.fat },
      ]
    : [];

  return (
    <View style={logicalStyle(styles.backdrop)}>
      <Pressable style={logicalStyle(StyleSheet.absoluteFill)} onPress={onClose} accessibilityLabel={tx('إغلاق')} />
      <View style={logicalStyle([styles.sheet, { backgroundColor: colors.background, paddingBottom: insets.bottom + 16 }])}>
        <View style={logicalStyle([styles.grabber, { backgroundColor: colors.border }])} />
        <KeyboardAwareScrollViewCompat contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={logicalStyle(styles.topRow)}>
            <Pressable accessibilityRole="button" accessibilityLabel={tx('إغلاق')} onPress={onClose} hitSlop={8} testID="close-product-detail" style={logicalStyle([styles.close, { backgroundColor: colors.muted }])}>
              <Feather name="x" size={18} color={colors.foreground} />
            </Pressable>
            <FavoriteButton active={favorite} onPress={onToggleFavorite} testID="detail-favorite-toggle" size={40} />
          </View>

          <View style={logicalStyle(styles.hero)}>
            <ProductImage uri={food.image} size={120} radius={24} />
            <View style={logicalStyle(styles.heroText)}>
              <Text style={logicalStyle([styles.name, { color: colors.foreground }])}>{food.name}</Text>
              <Text style={logicalStyle([styles.brand, { color: colors.mutedForeground }])}>{food.brand || tx('علامة تجارية غير مذكورة')}</Text>
              <ConfidenceBadge food={food} />
            </View>
          </View>

          <View style={logicalStyle([styles.metaBox, { backgroundColor: colors.card, borderColor: colors.border }])}>
            <MetaLine icon="database" text={foodSourceLabel(food)} />
            {market ? <MetaLine icon="shopping-bag" text={market} /> : null}
            {origin ? <MetaLine icon="map-pin" text={origin} /> : null}
            {food.barcode ? <MetaLine icon="hash" text={tx('باركود {0}', food.barcode)} /> : null}
            {food.packageQuantity ? <MetaLine icon="package" text={tx('حجم العبوة: {0}', food.packageQuantity)} /> : null}
            {food.nutritionConfidenceReason ? (
              <MetaLine
                icon="info"
                text={'missingNutrition' in food && food.missingNutrition.length
                  ? tx('Missing nutrition data: {0}. Add the values from the product label before adding this item.', food.missingNutrition.map((item) => tx(item)).join(', '))
                  : tx(food.nutritionConfidenceReason)}
              />
            ) : null}
            {sourceUrl ? (
              <Pressable
                accessibilityRole="link"
                accessibilityLabel={tx('فتح رابط مصدر القيم الغذائية')}
                testID="product-source-link"
                onPress={() => {
                  void Linking.openURL(sourceUrl).catch((error) => {
                    console.warn('Could not open the nutrition source', error);
                  });
                }}
              >
                <MetaLine
                  icon="external-link"
                  text={tx(food.nutritionConfidenceReason?.startsWith('مصدر ثانوي:')
                    ? 'فتح المصدر الثانوي'
                    : 'فتح المصدر')}
                />
              </Pressable>
            ) : null}
          </View>

          {nutritionRating ? (
            <View style={logicalStyle([styles.nutritionRating, { backgroundColor: colors.card, borderColor: colors.border }])}>
              <View style={logicalStyle(styles.nutritionRatingHeading)}>
                <Text style={logicalStyle([styles.nutritionRatingBadge, { color: ratingColor, backgroundColor: colors.secondary }])}>
                  {ratingLabel}
                </Text>
                <Text style={logicalStyle([styles.nutritionRatingTitle, { color: colors.foreground }])}>
                  {tx('مؤشر مبسط للملصق')}
                </Text>
              </View>
              <Text style={logicalStyle([styles.nutritionRatingLine, { color: colors.foreground }])}>{nutritionRating.strength}</Text>
              <Text style={logicalStyle([styles.nutritionRatingLine, { color: colors.mutedForeground }])}>{nutritionRating.note}</Text>
              <Text style={logicalStyle([styles.nutritionRatingDisclaimer, { color: colors.mutedForeground }])}>
                {tx('ليس تصنيفًا طبيًا. يعتمد على القيم المتوفرة لكل 100 غ أو مل، والبيانات الناقصة لا تُعامل كصفر.')}
              </Text>
            </View>
          ) : null}

          {complete ? (
            <>
              <View style={logicalStyle([styles.table, { backgroundColor: colors.card, borderColor: colors.border }])}>
                <View style={logicalStyle([styles.tableRow, styles.tableHead, { borderBottomColor: colors.border }])}>
                  <Text style={logicalStyle([styles.cellLabel, { color: colors.mutedForeground }])}>{tx('القيمة')}</Text>
                  <Text style={logicalStyle([styles.cell, { color: colors.mutedForeground }])}>{tx('لكل ')}{basisLabel(food)}</Text>
                  <Text style={logicalStyle([styles.cell, { color: colors.mutedForeground }])}>{tx('لكميتك')}</Text>
                </View>
                {rows.map((row) => (
                  <View key={row.label} style={logicalStyle(styles.tableRow)}>
                    <View style={logicalStyle(styles.cellLabelWrap)}>
                      <View style={logicalStyle([styles.dot, { backgroundColor: row.tint }])} />
                      <Text style={logicalStyle([styles.cellLabel, { color: colors.foreground }])}>{row.label}</Text>
                    </View>
                    <Text style={logicalStyle([styles.cell, { color: colors.foreground }])}>{food.nutritionIsApproximate ? '≈ ' : ''}{row.per100}</Text>
                    <Text style={logicalStyle([styles.cell, styles.cellStrong, { color: row.tint }])}>{row.scaled}</Text>
                  </View>
                ))}
              </View>

              <Text style={logicalStyle([styles.label, { color: colors.foreground }])}>{tx('الكمية (')}{unit})</Text>
              <View style={logicalStyle(styles.qtyRow)}>
                <TextInput
                  value={text}
                  onChangeText={setText}
                  keyboardType="decimal-pad"
                  testID="detail-quantity-input"
                  accessibilityLabel={tx('الكمية')}
                  style={logicalStyle([styles.qtyInput, { color: colors.foreground, backgroundColor: colors.card, borderColor: valid ? colors.border : colors.destructive }])}
                />
                <View style={logicalStyle(styles.quickRow)}>
                  {quickAmounts.map((value) => (
                    <Pressable
                      key={value}
                      onPress={() => setText(String(value))}
                      style={logicalStyle([styles.quick, { backgroundColor: amount === value ? colors.primary : colors.muted }])}
                    >
                      <Text style={logicalStyle([styles.quickText, { color: amount === value ? colors.primaryForeground : colors.foreground }])}>{value}</Text>
                    </Pressable>
                  ))}
                </View>
                {food.servingOptions?.length ? (
                  <View style={logicalStyle(styles.quickRow)}>
                    {food.servingOptions.map((option) => (
                      <Pressable
                        key={`${option.label}-${option.grams}`}
                        accessibilityRole="button"
                        accessibilityLabel={tx('{0}, {1} غرام', option.label, option.grams)}
                        onPress={() => setText(String(option.grams))}
                        testID={`serving-option-${food.id}-${option.grams}`}
                        style={logicalStyle([
                          styles.quick,
                          { backgroundColor: amount === option.grams ? colors.primary : colors.accent },
                        ])}
                      >
                        <Text
                          style={logicalStyle([
                            styles.quickText,
                            { color: amount === option.grams ? colors.primaryForeground : colors.foreground },
                          ])}
                        >
                          {tx('{0} · {1} غ', option.label, option.grams)}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>
              {!valid ? <Text style={logicalStyle([styles.warn, { color: colors.destructive }])}>{tx('أدخل كمية بين 1 و 5000.')}</Text> : null}
              {diaryTarget ? (
                <View style={logicalStyle({ gap: 10 })}>
                  <Text style={logicalStyle([styles.missingTitle, { color: colors.foreground }])}>{tx('الإضافة إلى سجل يومك مباشرة')}</Text>
                  <DateStepper date={diaryTarget.date} onChange={diaryTarget.onDateChange} testIDPrefix="barcode-diary-date" />
                  <Text style={logicalStyle([styles.brand, { color: colors.foreground }])}>{tx('الوجبة')}</Text>
                  <View style={logicalStyle(styles.quickRow)}>
                    {mealOptions.map(meal => (
                      <Pressable
                        key={meal}
                        accessibilityRole="button"
                        accessibilityState={{ selected: diaryTarget.meal === meal }}
                        testID={`barcode-meal-${mealOptions.indexOf(meal)}`}
                        onPress={() => diaryTarget.onMealChange(meal)}
                        style={logicalStyle([styles.quick, { backgroundColor: diaryTarget.meal === meal ? colors.primary : colors.muted }])}
                      >
                        <Text style={logicalStyle([styles.quickText, { color: diaryTarget.meal === meal ? colors.primaryForeground : colors.foreground }])}>{mealLabel(meal)}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}
              {complete && food.nutritionBasis !== 'serving' ? (
                <FoodCorrectionForm food={food as FoodProduct} />
              ) : null}
              {error ? <Text accessibilityRole="alert" testID="detail-add-error" style={logicalStyle([styles.warn, { color: colors.destructive }])}>{error}</Text> : null}
              <ActionButton
                title={diaryTarget ? tx('إضافة إلى يومي') : tx('أضف إلى مسودة الوجبة')}
                onPress={() => valid && targetValid && onAdd(food, amount)}
                disabled={!valid || !targetValid}
                icon={<Feather name="plus" size={17} color={colors.primaryForeground} />}
                testID="confirm-add-food"
              />
            </>
          ) : (
            <View style={logicalStyle([styles.missingBox, { borderColor: colors.destructive, backgroundColor: colors.card }])}>
              <Text style={logicalStyle([styles.missingTitle, { color: colors.destructive }])}>{tx('القيم الغذائية غير مكتملة')}</Text>
              <Text style={logicalStyle([styles.missingText, { color: colors.mutedForeground }])}>
                {tx('غير متوفر في المصدر: ')}{food.missingNutrition.map((item) => tx(item)).join(tx('، ')) || tx('بعض الماكروز')}{tx('. لا نعرضها كصفر؛ أكملها من الملصق قبل التسجيل.')}</Text>
              {food.calories !== undefined ? (
                <Text style={logicalStyle([styles.missingText, { color: colors.foreground }])}>
                  {food.nutritionIsApproximate ? '≈ ' : ''}{food.calories} {tx('سعرة')} / {food.serving || tx('الحصة')}
                </Text>
              ) : null}
              {food.protein !== undefined ? (
                <Text style={logicalStyle([styles.missingText, { color: colors.foreground }])}>
                  {food.nutritionIsApproximate ? '≈ ' : ''}{food.protein} {tx('غ بروتين')}
                </Text>
              ) : null}
              {food.carbs !== undefined ? (
                <Text style={logicalStyle([styles.missingText, { color: colors.foreground }])}>
                  {food.nutritionIsApproximate ? '≈ ' : ''}{food.carbs} {tx('غ كربوهيدرات')}
                </Text>
              ) : null}
              {food.fat !== undefined ? (
                <Text style={logicalStyle([styles.missingText, { color: colors.foreground }])}>
                  {food.nutritionIsApproximate ? '≈ ' : ''}{food.fat} {tx('غ دهون')}
                </Text>
              ) : null}
              <ActionButton
                title={tx('أكمل القيم من الملصق')}
                onPress={() => {
                  onClose();
                  router.push({ pathname: '/manual-food', params: { name: food.name, brand: food.brand, barcode: food.barcode } });
                }}
                icon={<Feather name="edit-3" size={17} color={colors.primaryForeground} />}
                testID="complete-missing-nutrition"
              />
            </View>
          )}
        </KeyboardAwareScrollViewCompat>
      </View>
    </View>
  );
}

function MetaLine({ icon, text }: { icon: React.ComponentProps<typeof Feather>['name']; text: string }) {
  useUiLanguage();
  const colors = useColors();
  return (
    <View style={logicalStyle(styles.metaLine)}>
      <Feather name={icon} size={13} color={colors.mutedForeground} />
      <Text style={logicalStyle([styles.metaText, { color: colors.foreground }])}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(20,24,20,0.45)' },
  sheet: { maxHeight: '92%', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 8 },
  grabber: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, marginBottom: 6 },
  content: { paddingHorizontal: 20, gap: 14, paddingBottom: 12 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  close: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  hero: { flexDirection: 'row-reverse', gap: 14, alignItems: 'center' },
  heroText: { flex: 1, alignItems: 'flex-end', gap: 6 },
  name: { fontSize: 19, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl', lineHeight: 26 },
  brand: { fontSize: 13, textAlign: 'right' },
  metaBox: { borderWidth: 1, borderRadius: 18, padding: 12, gap: 8 },
  nutritionRating: { borderWidth: 1, borderRadius: 16, padding: 12, gap: 7 },
  nutritionRatingHeading: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  nutritionRatingTitle: { flex: 1, fontSize: 13, fontWeight: '800', textAlign: 'right' },
  nutritionRatingBadge: { overflow: 'hidden', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 10, fontSize: 11, fontWeight: '800', textAlign: 'center' },
  nutritionRatingLine: { fontSize: 12, lineHeight: 18, textAlign: 'right', writingDirection: 'rtl' },
  nutritionRatingDisclaimer: { fontSize: 10, lineHeight: 16, textAlign: 'right', writingDirection: 'rtl' },
  metaLine: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 8 },
  metaText: { flex: 1, fontSize: 12, lineHeight: 18, textAlign: 'right', writingDirection: 'rtl' },
  table: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 4 },
  tableRow: { flexDirection: 'row-reverse', alignItems: 'center', paddingVertical: 9 },
  tableHead: { borderBottomWidth: 1 },
  cellLabelWrap: { flex: 1.3, flexDirection: 'row-reverse', alignItems: 'center', gap: 6 },
  cellLabel: { flex: 1.3, fontSize: 13, fontWeight: '700', textAlign: 'right' },
  cell: { flex: 1, fontSize: 13, textAlign: 'center' },
  cellStrong: { fontWeight: '800' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  label: { fontSize: 13, fontWeight: '700', textAlign: 'right' },
  qtyRow: { gap: 10 },
  qtyInput: { minHeight: 52, borderWidth: 1, borderRadius: 16, fontSize: 20, fontWeight: '800', textAlign: 'center' },
  quickRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 7 },
  quick: { minWidth: 48, paddingVertical: 9, paddingHorizontal: 10, borderRadius: 12, alignItems: 'center' },
  quickText: { fontSize: 13, fontWeight: '700' },
  warn: { fontSize: 12, textAlign: 'right' },
  missingBox: { borderWidth: 1, borderRadius: 18, padding: 14, gap: 10 },
  missingTitle: { fontSize: 15, fontWeight: '800', textAlign: 'right' },
  missingText: { fontSize: 12, lineHeight: 19, textAlign: 'right', writingDirection: 'rtl' },
});
