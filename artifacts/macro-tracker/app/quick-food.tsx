import { Feather } from '@/components/SafeFeather';
import * as Haptics from 'expo-haptics';
import { useAnalyzeFoodNutrition, type FoodNutritionAnalysis } from '@workspace/api-client-react';
import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { ActionButton, Card, Field, Heading, SmallTag } from '@/components/MacroUI';
import { useMacro, type MealName } from '@/context/MacroContext';
import { useColors } from '@/hooks/useColors';
import { foodAmountUnit, type FoodProduct } from '@/lib/foods';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { parseDecimalInput } from '@/lib/number-input';
import { createRequestGate } from '@/lib/manual-food-analysis';

const MEALS: MealName[] = ['الفطور', 'الغداء', 'العشاء', 'وجبة خفيفة'];

function normalizeDigits(value: string): string {
  return value
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٫،]/g, '.');
}

function findAmount(description: string): { value: string; unit: 'g' | 'ml' } | null {
  const normalized = normalizeDigits(description);
  const match = normalized.match(
    /(\d+(?:\.\d+)?)\s*(كيلوغرام|كيلو|كغ|kg|جرام|غرام|غ|ملليلتر|مليلتر|مل|ml|grams?|g)(?=$|[\s،,.])/i,
  );
  if (!match) return null;

  const rawValue = Number(match[1]);
  if (!Number.isFinite(rawValue) || rawValue <= 0) return null;
  const unitText = match[2].toLowerCase();
  const isMilliliters = /مل|ml/.test(unitText);
  const isKilograms = /كيلوغرام|كيلو|كغ|kg/.test(unitText);
  const amount = isKilograms ? rawValue * 1000 : rawValue;
  return { value: String(amount), unit: isMilliliters ? 'ml' : 'g' };
}

function readAiError(error: unknown): string {
  if (error && typeof error === 'object' && 'data' in error) {
    const data = (error as { data?: { error?: string } }).data;
    if (data?.error) return data.error;
  }
  return 'تعذر تحليل الوصف الآن. تحقق من الاتصال وحاول مرة أخرى.';
}

function displayMacro(value: number, digits = 1): string {
  return value.toFixed(digits).replace(/\.0$/, '');
}

export default function QuickFoodScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { addFood } = useMacro();
  const analyzeMutation = useAnalyzeFoodNutrition();
  const [description, setDescription] = useState('');
  const [aiConsent, setAiConsent] = useState(false);
  const [analysis, setAnalysis] = useState<FoodNutritionAnalysis | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [unitMismatch, setUnitMismatch] = useState(false);
  const [basis, setBasis] = useState<'100g' | '100ml'>('100g');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [meal, setMeal] = useState<MealName>('وجبة خفيفة');
  const gate = useRef(createRequestGate());
  const saving = useRef(false);
  const [busy, setBusy] = useState(false);
  const [edited, setEdited] = useState(false);
  useEffect(() => () => { gate.current.invalidate(); }, []);

  const resetAnalysis = () => {
    gate.current.invalidate();
    setBusy(false);
    setEdited(false);
    setAnalysis(null);
    setEditMode(false);
    setName('');
    setAmount('');
    setUnitMismatch(false);
    setCalories('');
    setProtein('');
    setCarbs('');
    setFat('');
  };

  const analyzeDescription = async () => {
    if (busy) return;
    if (!aiConsent) {
      Alert.alert('الموافقة مطلوبة', 'وافق على إرسال وصف الطعام إلى OpenAI عبر Replit قبل التحليل.');
      return;
    }
    if (!description.trim()) {
      Alert.alert('اكتب ما أكلت', 'مثال: أكلت تفاحة 150 جرام.');
      return;
    }

    const requestId = gate.current.next();
    const submitted = description.trim();
    setBusy(true);
    setAnalysis(null);
    setEdited(false);
    try {
      const result = await analyzeMutation.mutateAsync({
        data: {
          sessionConsent: true,
          details: submitted,
        },
      });
      if (!gate.current.isCurrent(requestId)) return;
      setAnalysis(result);
      setBasis(result.basis);
      setName(result.productName.trim() || description.trim());
      setCalories(result.calories === null ? '' : String(result.calories));
      setProtein(result.protein === null ? '' : String(result.protein));
      setCarbs(result.carbs === null ? '' : String(result.carbs));
      setFat(result.fat === null ? '' : String(result.fat));

      const parsedAmount = findAmount(submitted);
      const expectedUnit = result.basis === '100ml' ? 'ml' : 'g';
      if (parsedAmount && parsedAmount.unit === expectedUnit) {
        setAmount(parsedAmount.value);
        setUnitMismatch(false);
      } else {
        setAmount('');
        setUnitMismatch(Boolean(parsedAmount));
      }
      setEditMode(result.status !== 'ready');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      if (gate.current.isCurrent(requestId)) Alert.alert('تعذر التحليل', readAiError(error));
    } finally {
      if (gate.current.isCurrent(requestId)) setBusy(false);
    }
  };

  const amountValue = parseDecimalInput(amount) ?? Number.NaN;
  const nutrientValues = [calories, protein, carbs, fat].map((value) => parseDecimalInput(value) ?? Number.NaN);
  const hasNutrition = [calories, protein, carbs, fat].every((value) => value.trim() !== '')
    && nutrientValues.every((value) => Number.isFinite(value) && value >= 0)
    && nutrientValues[0] <= 1200
    && nutrientValues.slice(1).every((value) => value <= 100);
  const validAmount = Number.isFinite(amountValue) && amountValue > 0 && amountValue <= 10000;
  const canAdd = Boolean(!busy && analysis && name.trim() && hasNutrition && validAmount && !unitMismatch);
  const portionScale = validAmount ? amountValue / 100 : 0;
  const portionCalories = Math.round(nutrientValues[0] * portionScale);
  const portionProtein = nutrientValues[1] * portionScale;
  const portionCarbs = nutrientValues[2] * portionScale;
  const portionFat = nutrientValues[3] * portionScale;
  const unit = foodAmountUnit({ nutritionBasis: basis });

  const addToDiary = () => {
    if (!canAdd || !analysis || saving.current) return;
    saving.current = true;
    const confidence = edited ? undefined : analysis.status === 'ready' && analysis.sourceType !== 'unknown'
      ? analysis.confidence
      : analysis.status === 'needs_details' && analysis.sourceType !== 'unknown'
        ? 'low'
        : undefined;
    const food: FoodProduct = {
      id: `quick-ai-${Date.now()}`,
      name: name.trim(),
      brand: '',
      calories: nutrientValues[0],
      protein: nutrientValues[1],
      carbs: nutrientValues[2],
      fat: nutrientValues[3],
      nutritionBasis: basis,
      nutritionConfidence: confidence,
      nutritionIsApproximate: analysis.sourceType === 'estimate' ? true : undefined,
      nutritionConfidenceReason: !edited && analysis.sourceType !== 'unknown' && analysis.status !== 'unreadable'
        ? `${analysis.notes}${analysis.sourceUrl ? ` ${analysis.sourceUrl}` : ''}`
        : undefined,
      nutritionComplete: true,
      source: 'manual',
    };
    addFood(food, meal, amountValue);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  };

  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.modalHeader, { paddingTop: topInset + 8 }]}>
        <Pressable onPress={() => router.back()} style={styles.close} accessibilityLabel="إغلاق">
          <Feather name="x" size={21} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>إضافة سريعة</Text>
      </View>
      <KeyboardAwareScrollViewCompat
        style={styles.screen}
        contentContainerStyle={[styles.content, { paddingBottom: bottomInset + 30 }]}
        bottomOffset={70}
        keyboardShouldPersistTaps="handled"
      >
        <Heading title="وش أكلت؟" subtitle="اكتب الصنف والكمية. نستخدم مرجعًا ثابتًا عند توفر تطابق، ولا نخمن أرقام الأطعمة غير المحددة." />

        <Card style={styles.inputCard}>
          <Field
            label="وصف الطعام والكمية"
            value={description}
            onChangeText={(value) => {
              setDescription(value);
              resetAnalysis();
            }}
            placeholder="مثال: أكلت تفاحة 150 جرام"
            multiline
            maxLength={1200}
            returnKeyType="default"
            style={styles.descriptionInput}
            testID="quick-food-description"
          />
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: aiConsent }}
            onPress={() => setAiConsent((value) => !value)}
            style={styles.consentRow}
            testID="quick-food-ai-consent"
          >
            <View style={[
              styles.checkbox,
              { borderColor: aiConsent ? colors.primary : colors.border, backgroundColor: aiConsent ? colors.primary : colors.card },
            ]}>
              {aiConsent ? <Feather name="check" size={13} color={colors.primaryForeground} /> : null}
            </View>
            <Text style={[styles.consentText, { color: colors.mutedForeground }]}>
              أوافق على إرسال الوصف إلى OpenAI عبر Replit. يستهلك ذلك رصيد Replit.
            </Text>
          </Pressable>
          <ActionButton
            title="احسب الماكروز"
            onPress={() => void analyzeDescription()}
            loading={busy}
            disabled={busy || !aiConsent || !description.trim()}
            icon={<Feather name="zap" size={17} color={colors.primaryForeground} />}
            testID="quick-food-analyze"
          />
        </Card>

        {analysis ? (
          <>
            <Card style={styles.resultCard}>
              <View style={styles.resultHeading}>
                <View style={[styles.resultIcon, { backgroundColor: colors.accent }]}>
                  <Feather name={analysis.sourceType === 'estimate' ? 'activity' : 'check-circle'} size={18} color={colors.accentForeground} />
                </View>
                <View style={styles.resultHeadingText}>
                  <Text style={[styles.foodName, { color: colors.foreground }]}>{name || 'نتيجة التحليل'}</Text>
                  <Text style={[styles.basisText, { color: colors.mutedForeground }]}>
                    {validAmount ? `${amount} ${unit}` : `القيم لكل 100 ${unit}`}
                  </Text>
                </View>
              </View>
              <SmallTag
                label={
                  edited ? 'قيم معدلة يدويًا' : analysis.sourceType === 'catalog' ? 'مرجع غذائي ثابت · USDA' : analysis.sourceType === 'estimate'
                    ? 'تقدير تقريبي · ثقة منخفضة'
                    : analysis.status === 'ready'
                      ? 'قراءة ملصق · راجع القيم'
                      : 'يحتاج تفاصيل إضافية'
                }
                active={!edited && analysis.status === 'ready' && analysis.confidence === 'medium'}
              />
              <Text style={[styles.analysisNote, { color: colors.mutedForeground }]}>{analysis.notes}</Text>
              <Text style={[styles.basisText, { color: colors.mutedForeground }]}>
                الأساس لكل 100 {unit}: {calories || '—'} سعرة · بروتين {protein || '—'} · كارب {carbs || '—'} · دهون {fat || '—'}. الأرقام أدناه لإجمالي الكمية.
              </Text>
              {unitMismatch ? (
                <Text style={[styles.warning, { color: colors.destructive }]}>
                  وحدة الكمية في وصفك لا تطابق وحدة القيم. أدخل الكمية بوحدة {unit} قبل الإضافة.
                </Text>
              ) : null}
              {analysis.missingDetails.length > 0 ? (
                <Text style={[styles.warning, { color: colors.destructive }]}>{analysis.missingDetails.join('، ')}</Text>
              ) : null}
              {validAmount && hasNutrition ? (
                <View style={styles.portionGrid}>
                  <View style={[styles.portionTile, { backgroundColor: colors.muted }]}>
                    <Text style={[styles.portionValue, { color: colors.foreground }]}>{portionCalories}</Text>
                    <Text style={[styles.portionLabel, { color: colors.mutedForeground }]}>سعرة</Text>
                  </View>
                  <View style={[styles.portionTile, { backgroundColor: colors.muted }]}>
                    <Text style={[styles.portionValue, { color: colors.protein }]}>{displayMacro(portionProtein)}</Text>
                    <Text style={[styles.portionLabel, { color: colors.mutedForeground }]}>بروتين غ</Text>
                  </View>
                  <View style={[styles.portionTile, { backgroundColor: colors.muted }]}>
                    <Text style={[styles.portionValue, { color: colors.carbs }]}>{displayMacro(portionCarbs)}</Text>
                    <Text style={[styles.portionLabel, { color: colors.mutedForeground }]}>كارب غ</Text>
                  </View>
                  <View style={[styles.portionTile, { backgroundColor: colors.muted }]}>
                    <Text style={[styles.portionValue, { color: colors.fat }]}>{displayMacro(portionFat)}</Text>
                    <Text style={[styles.portionLabel, { color: colors.mutedForeground }]}>دهون غ</Text>
                  </View>
                </View>
              ) : (
                <Text style={[styles.warning, { color: colors.mutedForeground }]}>
                  {validAmount ? 'لا توجد قيم كاملة للعرض بعد. افتح التعديل وأكمل الماكروز.' : `أدخل كمية الطعام بوحدة ${unit} لعرض الماكروز للوجبة.`}
                </Text>
              )}
              <View style={styles.resultActions}>
                {analysis.status !== 'ready' && <ActionButton
                  title="ابحث في مكتبة المنتجات"
                  secondary
                  onPress={() => router.push('/(tabs)/search')}
                />}
                <ActionButton
                  title={editMode ? 'إخفاء التعديل' : 'تعديل البيانات'}
                  onPress={() => setEditMode((value) => !value)}
                  secondary
                  icon={<Feather name="edit-3" size={16} color={colors.secondaryForeground} />}
                  testID="quick-food-edit"
                />
                <ActionButton
                  title={canAdd ? 'أضفها إلى يومي' : 'أكمل البيانات للإضافة'}
                  onPress={addToDiary}
                  disabled={!canAdd}
                  icon={<Feather name="plus" size={17} color={colors.primaryForeground} />}
                  testID="quick-food-add"
                />
              </View>
            </Card>

            {editMode ? (
              <Card style={styles.editCard}>
                <Heading title="راجع أو عدّل" subtitle={`القيم أدناه لكل 100 ${unit}.`} />
                <Field
                  label="اسم الطعام"
                  value={name}
                  onChangeText={(value) => { setName(value); setEdited(true); }}
                  placeholder="مثال: تفاحة"
                  maxLength={120}
                  testID="quick-food-name"
                />
                <Field
                  label={`الكمية التي أكلتها (${unit})`}
                  value={amount}
                  onChangeText={(value) => {
                    setAmount(value);
                    setUnitMismatch(false);
                  }}
                  keyboardType="decimal-pad"
                  placeholder={basis === '100ml' ? 'مثال: 250' : 'مثال: 150'}
                  testID="quick-food-amount"
                />
                <Field label="السعرات لكل 100" value={calories} onChangeText={v => { setCalories(v); setEdited(true); }} keyboardType="decimal-pad" placeholder="0" testID="quick-food-calories" />
                <Field label="البروتين (غ) لكل 100" value={protein} onChangeText={v => { setProtein(v); setEdited(true); }} keyboardType="decimal-pad" placeholder="0" testID="quick-food-protein" />
                <Field label="الكربوهيدرات (غ) لكل 100" value={carbs} onChangeText={v => { setCarbs(v); setEdited(true); }} keyboardType="decimal-pad" placeholder="0" testID="quick-food-carbs" />
                <Field label="الدهون (غ) لكل 100" value={fat} onChangeText={v => { setFat(v); setEdited(true); }} keyboardType="decimal-pad" placeholder="0" testID="quick-food-fat" />
                <View style={styles.mealPicker}>
                  {MEALS.map((option) => (
                    <Pressable key={option} onPress={() => setMeal(option)} testID={`quick-food-meal-${option}`}>
                      <SmallTag label={option} active={meal === option} />
                    </Pressable>
                  ))}
                </View>
                <Text style={[styles.disclaimer, { color: colors.mutedForeground }]}>
                  {analysis.sourceType === 'estimate'
                    ? 'هذا تقدير من الذكاء الاصطناعي وليس قيمة مؤكدة من الشركة المصنّعة.'
                    : 'راجع الملصق الغذائي وتأكد من القيم قبل إضافتها.'}
                </Text>
              </Card>
            ) : (
              <Card style={styles.mealCard}>
                <Text style={[styles.mealLabel, { color: colors.foreground }]}>إلى أي وجبة أضيفها؟</Text>
                <View style={styles.mealPicker}>
                  {MEALS.map((option) => (
                    <Pressable key={option} onPress={() => setMeal(option)} testID={`quick-food-meal-${option}`}>
                      <SmallTag label={option} active={meal === option} />
                    </Pressable>
                  ))}
                </View>
              </Card>
            )}
          </>
        ) : null}
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  modalHeader: { paddingHorizontal: 20, paddingBottom: 14, flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' },
  close: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '800' },
  content: { paddingHorizontal: 20, gap: 16 },
  inputCard: { gap: 14 },
  descriptionInput: { minHeight: 94, textAlignVertical: 'top' },
  consentRow: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 9 },
  checkbox: { width: 19, height: 19, borderWidth: 1.5, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  consentText: { flex: 1, fontSize: 11, lineHeight: 17, textAlign: 'right', writingDirection: 'rtl' },
  resultCard: { gap: 12 },
  resultHeading: { flexDirection: 'row-reverse', alignItems: 'center', gap: 11 },
  resultIcon: { width: 39, height: 39, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  resultHeadingText: { flex: 1, alignItems: 'flex-end', gap: 3 },
  foodName: { fontSize: 16, fontWeight: '800', textAlign: 'right' },
  basisText: { fontSize: 11, textAlign: 'right' },
  analysisNote: { fontSize: 12, lineHeight: 18, textAlign: 'right', writingDirection: 'rtl' },
  warning: { fontSize: 12, lineHeight: 18, textAlign: 'right', writingDirection: 'rtl' },
  portionGrid: { flexDirection: 'row-reverse', gap: 7 },
  portionTile: { flex: 1, minHeight: 68, borderRadius: 14, alignItems: 'center', justifyContent: 'center', gap: 3 },
  portionValue: { fontSize: 16, fontWeight: '800' },
  portionLabel: { fontSize: 10, textAlign: 'center' },
  resultActions: { gap: 9 },
  editCard: { gap: 14 },
  mealCard: { gap: 11 },
  mealLabel: { fontSize: 13, fontWeight: '800', textAlign: 'right' },
  mealPicker: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
  disclaimer: { fontSize: 11, lineHeight: 17, textAlign: 'right', writingDirection: 'rtl' },
});
