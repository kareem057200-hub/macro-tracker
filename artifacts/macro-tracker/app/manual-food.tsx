import { Feather } from '@/components/SafeFeather';
import * as Haptics from 'expo-haptics';
import {
  useAnalyzeFoodNutrition,
  type FoodNutritionAnalysis,
} from '@workspace/api-client-react';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { ActionButton, Card, Field, Heading, SmallTag } from '@/components/MacroUI';
import { useMacro, type MealName } from '@/context/MacroContext';
import {
  foodAmountUnit,
  searchFoods,
  type FoodProduct,
  type FoodSearchProduct,
} from '@/lib/foods';
import { useColors } from '@/hooks/useColors';
import { parseDecimalInput } from '@/lib/number-input';
import { normalizeNutritionLabel } from '@/lib/nutrition-label';
import { createRequestGate, fieldsFromAnalysis, nutritionMetaForSave } from '@/lib/manual-food-analysis';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const RAW_MAX = { calories: 1_200_000, macro: 100_000 };
const fmt = (n: number) => String(Math.round(n * 10) / 10);
type LabelValues = { calories: number; protein: number; carbs: number; fat: number };
type LabelPreview = { ok: true; values: LabelValues } | { ok: false; error: string };

function computeLabelPreview(raw: Record<keyof LabelValues, string>, reference: string): LabelPreview {
  const keys = ['calories', 'protein', 'carbs', 'fat'] as const;
  if (keys.some((k) => !raw[k].trim()) || !reference.trim()) return { ok: false, error: '' };
  const parsed = {} as LabelValues;
  for (const k of keys) {
    const v = parseDecimalInput(raw[k]);
    if (v === null || !Number.isFinite(v) || v < 0 || v > (k === 'calories' ? RAW_MAX.calories : RAW_MAX.macro)) {
      return { ok: false, error: 'أدخل أرقامًا صحيحة غير سالبة في حقول القيم.' };
    }
    parsed[k] = v;
  }
  const ref = parseDecimalInput(reference);
  if (ref === null || !(ref > 0)) return { ok: false, error: 'الكمية التي تخصها القيم يجب أن تكون أكبر من صفر.' };
  try {
    return { ok: true, values: normalizeNutritionLabel(parsed, ref) };
  } catch (error) {
    return { ok: false, error: error instanceof Error && error.message ? error.message : 'القيم لا تتناسب مع الكمية المحددة.' };
  }
}

const MEALS: MealName[] = ['الفطور', 'الغداء', 'العشاء', 'وجبة خفيفة'];

function isCompleteFood(food: FoodSearchProduct): food is FoodProduct {
  return food.nutritionComplete !== false;
}

function readAiError(error: unknown): string {
  if (error && typeof error === 'object' && 'data' in error) {
    const data = (error as { data?: { error?: string } }).data;
    if (data?.error) return data.error;
  }
  return 'تعذر تحليل الصورة الآن. تحقق من الاتصال وحاول مرة أخرى.';
}

export default function ManualFoodScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ barcode?: string; name?: string; brand?: string }>();
  const { addFood, cacheProductResults } = useMacro();
  const analyzeMutation = useAnalyzeFoodNutrition();
  const [name, setName] = useState(typeof params.name === 'string' ? params.name : '');
  const [brand, setBrand] = useState(typeof params.brand === 'string' ? params.brand : '');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [amount, setAmount] = useState('100');
  const [referenceAmount, setReferenceAmount] = useState('100');
  const [basis, setBasis] = useState<'100g' | '100ml'>('100g');
  const [meal, setMeal] = useState<MealName>('الغداء');
  const [details, setDetails] = useState('');
  const [photoUri, setPhotoUri] = useState('');
  const [photoBase64, setPhotoBase64] = useState('');
  const [aiConsent, setAiConsent] = useState(false);
  const [analysis, setAnalysis] = useState<FoodNutritionAnalysis | null>(null);
  const [catalogMatches, setCatalogMatches] = useState<FoodProduct[]>([]);
  const [catalogSearching, setCatalogSearching] = useState(false);
  const [catalogMessage, setCatalogMessage] = useState('');
  const [selectedCatalogFood, setSelectedCatalogFood] = useState<FoodProduct | null>(null);
  const [editedAfterAnalysis, setEditedAfterAnalysis] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const gateRef = useRef(createRequestGate());
  const savingRef = useRef(false);

  const clearCatalogSelection = () => {
    if (!selectedCatalogFood) return;
    setSelectedCatalogFood(null);
    setAnalysis(null);
  };

  // Any manual change to numbers or basis means the AI confidence no longer describes the values.
  const markNumbersEdited = () => {
    gateRef.current.invalidate();
    setAnalyzing(false);
    clearCatalogSelection();
    if (analysis) setEditedAfterAnalysis(true);
  };

  const cancelPendingAnalysis = () => {
    gateRef.current.invalidate();
    setAnalyzing(false);
    setCatalogSearching(false);
  };

  const chooseBasis = (next: '100g' | '100ml') => {
    if (next === basis) return;
    markNumbersEdited();
    setBasis(next);
  };

  const chooseCatalogFood = (food: FoodProduct) => {
    setEditedAfterAnalysis(false);
    setSelectedCatalogFood(food);
    setAnalysis(null);
    setName(food.name);
    setBrand(food.brand);
    setCalories(String(food.calories));
    setProtein(String(food.protein));
    setCarbs(String(food.carbs));
    setFat(String(food.fat));
    setBasis(food.nutritionBasis ?? '100g');
    setReferenceAmount('100');
  };

  const choosePhoto = async (source: 'camera' | 'library') => {
    try {
      if (Platform.OS !== 'web') {
        const permission = source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          Alert.alert(
            'نحتاج إذنك',
            source === 'camera'
              ? 'اسمح باستخدام الكاميرا لتصوير ملصق التغذية.'
              : 'اسمح باختيار صورة الملصق من مكتبة الصور.',
          );
          return;
        }
      }

      const result = source === 'camera'
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
      const asset = result.assets?.[0];
      if (result.canceled || !asset) return;

      let optimized = await ImageManipulator.manipulateAsync(
        asset.uri,
        [{ resize: { width: Math.min(asset.width || 1400, 1400) } }],
        { compress: 0.62, format: ImageManipulator.SaveFormat.JPEG, base64: true },
      );
      if (!optimized.base64) throw new Error('Image processing did not return image data');
      if (optimized.base64.length > 4_000_000) {
        optimized = await ImageManipulator.manipulateAsync(
          asset.uri,
          [{ resize: { width: 900 } }],
          { compress: 0.45, format: ImageManipulator.SaveFormat.JPEG, base64: true },
        );
      }
      if (!optimized.base64 || optimized.base64.length > 4_000_000) {
        Alert.alert('الصورة كبيرة', 'اختر صورة أصغر أو صوّر الملصق عن قرب.');
        return;
      }

      cancelPendingAnalysis();
      setPhotoUri(optimized.uri);
      setPhotoBase64(optimized.base64);
      setAnalysis(null);
      setCatalogMatches([]);
      setCatalogMessage('');
      setSelectedCatalogFood(null);
    } catch {
      Alert.alert('تعذر فتح الصورة', 'تحقق من أذونات الكاميرا والصور ثم حاول مرة أخرى.');
    }
  };

  const analyzeNutrition = async () => {
    if (!aiConsent) {
      Alert.alert('الموافقة مطلوبة', 'وافق على إرسال الصورة والوصف إلى OpenAI عبر Replit قبل التحليل.');
      return;
    }
    if (!photoBase64 && !details.trim()) {
      Alert.alert('أضف معلومات للتحليل', 'صوّر ملصق التغذية أو اكتب تفاصيل المنتج ومكوناته والكمية.');
      return;
    }
    const token = gateRef.current.next();
    setAnalyzing(true);
    setCatalogSearching(false);
    try {
      setCatalogMatches([]);
      setCatalogMessage('');
      setSelectedCatalogFood(null);
      const result = await analyzeMutation.mutateAsync({
        data: {
          sessionConsent: true,
          productName: name.trim(),
          brand: brand.trim(),
          details: details.trim(),
          imageBase64: photoBase64 || undefined,
          imageMimeType: photoBase64 ? 'image/jpeg' : undefined,
        },
      });
      if (!gateRef.current.isCurrent(token)) return;
      const next = fieldsFromAnalysis(result, { name, brand, calories, protein, carbs, fat, basis });
      setAnalysis(result);
      setEditedAfterAnalysis(false);
      setName(next.name);
      setBrand(next.brand);
      setBasis(next.basis);
      setReferenceAmount('100');
      setCalories(next.calories);
      setProtein(next.protein);
      setCarbs(next.carbs);
      setFat(next.fat);
      setAnalyzing(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      const searchTerm = [next.brand, next.name]
        .map((value) => value.trim())
        .filter(Boolean)
        .join(' ')
        .slice(0, 160);
      if (searchTerm) {
        setCatalogSearching(true);
        const catalogSearches = await Promise.allSettled([
          searchFoods(searchTerm, 1, 'saudi'),
          searchFoods(searchTerm, 1, 'global'),
        ]);
        if (!gateRef.current.isCurrent(token)) return;
        const foundProducts = catalogSearches.flatMap((searchResult) =>
          searchResult.status === 'fulfilled' ? searchResult.value.foods : [],
        );
        const seenProducts = new Set<string>();
        const completeProducts = foundProducts.filter(isCompleteFood).filter((food) => {
          const key = food.barcode || food.id;
          if (seenProducts.has(key)) return false;
          seenProducts.add(key);
          return true;
        }).slice(0, 4);
        setCatalogMatches(completeProducts);
        cacheProductResults(completeProducts);
        setCatalogMessage(completeProducts.length > 0
          ? 'هذه نتائج محتملة من مكتبة المنتجات؛ طابق الاسم والعلامة قبل اختيارها.'
          : 'لم نجد تطابقًا مكتمل الماكروز. راجع القيم التي قرأناها من الملصق أو أضف التفاصيل يدويًا.');
        setCatalogSearching(false);
      }
    } catch (error) {
      if (!gateRef.current.isCurrent(token)) return;
      setAnalyzing(false);
      setCatalogSearching(false);
      Alert.alert('تعذر التحليل', readAiError(error));
    }
  };

  const save = () => {
    if (savingRef.current) return;
    if (analyzing || analyzeMutation.isPending) {
      return Alert.alert('التحليل جارٍ', 'انتظر حتى ينتهي التحليل وراجع القيم قبل الحفظ.');
    }
    if ([calories, protein, carbs, fat].some((value) => !value.trim())) {
      return Alert.alert('الماكروز ناقصة', 'أدخل السعرات والبروتين والكربوهيدرات والدهون، ثم راجعها قبل الحفظ.');
    }
    const values = [calories, protein, carbs, fat, amount].map((raw) => parseDecimalInput(raw) ?? Number.NaN);
    let per100 = { calories: values[0], protein: values[1], carbs: values[2], fat: values[3] };
    if (!name.trim()) return Alert.alert('اسم المنتج مطلوب', 'اكتب اسم المنتج أولًا.');
    if (!meal.trim()) return Alert.alert('اسم الوجبة مطلوب', 'اكتب اسمًا للوجبة أو اختر أحد الخيارات.');
    if (values.some((value) => !Number.isFinite(value) || value < 0) || values[4] <= 0) {
      return Alert.alert('تحقق من القيم', 'أدخل أرقامًا صحيحة، والكمية يجب أن تكون أكبر من صفر.');
    }
    if (!selectedCatalogFood) {
      if (!labelPreview.ok) return Alert.alert('تحقق من قيم الملصق', labelPreview.error || 'راجع القيم والكمية المحددة.');
      per100 = labelPreview.values;
    }
    const meta = nutritionMetaForSave(analysis, editedAfterAnalysis);
    const food: FoodProduct = selectedCatalogFood ?? {
        id: `manual-${Date.now()}`,
        name: name.trim(),
        brand: brand.trim(),
        calories: per100.calories,
        protein: per100.protein,
        carbs: per100.carbs,
        fat: per100.fat,
        nutritionBasis: basis,
        nutritionConfidence: meta.nutritionConfidence,
        nutritionIsApproximate: meta.nutritionIsApproximate,
        nutritionConfidenceReason: meta.nutritionConfidenceReason,
        barcode: typeof params.barcode === 'string' ? params.barcode : undefined,
        nutritionComplete: true,
        source: 'manual',
      };
    savingRef.current = true;
    addFood(food, meal, values[4]);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.back();
  };
  const unit = foodAmountUnit({ nutritionBasis: basis });
  const labelPreview = computeLabelPreview({ calories, protein, carbs, fat }, referenceAmount);
  const consumedPreview = (() => {
    const eaten = parseDecimalInput(amount);
    if (!labelPreview.ok || eaten === null || !(eaten > 0)) return null;
    const f = eaten / 100;
    return { calories: labelPreview.values.calories * f, protein: labelPreview.values.protein * f, carbs: labelPreview.values.carbs * f, fat: labelPreview.values.fat * f };
  })();
  const hasAiValues = analysis?.status === 'ready' && !selectedCatalogFood && !editedAfterAnalysis;
  const isAnalyzing = analyzing || analyzeMutation.isPending;

  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;
  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.modalHeader, { paddingTop: topInset + 8 }]}>
        <Pressable onPress={() => router.back()} style={styles.close} accessibilityLabel="إغلاق">
          <Feather name="x" size={21} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>منتج جديد</Text>
      </View>
      <KeyboardAwareScrollViewCompat
        style={styles.screen}
        contentContainerStyle={[styles.content, { paddingBottom: bottomInset + 30 }]}
        bottomOffset={70}
        keyboardShouldPersistTaps="handled"
      >
        <Heading
          title={params.name ? 'أكمل بيانات المنتج' : 'أضف بيانات المنتج'}
          subtitle={params.name
            ? 'بيانات الماكروز ناقصة؛ انقلها من الملصق لأي كمية مكتوبة عليه.'
            : 'انقل القيم كما في الملصق لأي كمية (30 غ، حصة 200 مل...) أو استخدم المساعدة الذكية.'}
        />
        {params.barcode ? (
          <Card style={styles.barcodeCard}>
            <Feather name="maximize" size={17} color={colors.accentForeground} />
            <Text style={[styles.barcodeText, { color: colors.foreground }]}>{params.barcode}</Text>
            <SmallTag label="باركود" active />
          </Card>
        ) : null}
        <Card style={styles.aiCard}>
          <View style={styles.aiHeading}>
            <View style={[styles.aiIcon, { backgroundColor: colors.muted }]}>
              <Feather name="zap" size={17} color={colors.primary} />
            </View>
            <View style={styles.aiHeadingText}>
              <Text style={[styles.aiTitle, { color: colors.foreground }]}>استخراج الماكروز بالذكاء الاصطناعي</Text>
              <Text style={[styles.aiHint, { color: colors.mutedForeground }]}>
                صوّر المنتج من جهة جدول التغذية؛ نقرأ الملصق ونبحث عن مطابقات في المكتبة. راجع الاسم والقيم قبل الإضافة.
              </Text>
            </View>
          </View>
          {photoUri ? (
            <View style={styles.photoPreviewWrap}>
              <Image source={{ uri: photoUri }} style={styles.photoPreview} contentFit="cover" />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="إزالة الصورة"
                onPress={() => {
                  cancelPendingAnalysis();
                  setPhotoUri('');
                  setPhotoBase64('');
                  setAnalysis(null);
                }}
                style={[styles.removePhoto, { backgroundColor: colors.card }]}
              >
                <Feather name="x" size={17} color={colors.destructive} />
              </Pressable>
            </View>
          ) : null}
          <View style={styles.photoActions}>
            <Pressable
              accessibilityRole="button"
              onPress={() => void choosePhoto('camera')}
              style={[styles.photoButton, { backgroundColor: colors.muted }]}
              testID="food-photo-camera"
            >
              <Feather name="camera" size={16} color={colors.primary} />
              <Text style={[styles.photoButtonText, { color: colors.foreground }]}>صوّر ملصق المنتج</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => void choosePhoto('library')}
              style={[styles.photoButton, { backgroundColor: colors.muted }]}
              testID="food-photo-library"
            >
              <Feather name="image" size={16} color={colors.primary} />
              <Text style={[styles.photoButtonText, { color: colors.foreground }]}>أرفق صورة المنتج</Text>
            </Pressable>
          </View>
          <Field
            label="تفاصيل إضافية (اختياري مع الصورة)"
            value={details}
            onChangeText={value => { cancelPendingAnalysis(); setDetails(value); setAnalysis(null); }}
            placeholder="مثال: الحصة 170 غ، أو مكونات الوجبة وكمياتها"
            multiline
            maxLength={1200}
            testID="food-ai-details"
          />
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: aiConsent }}
            onPress={() => setAiConsent((value) => !value)}
            style={styles.consentRow}
            testID="food-ai-consent"
          >
            <View style={[
              styles.checkbox,
              { borderColor: aiConsent ? colors.primary : colors.border, backgroundColor: aiConsent ? colors.primary : colors.card },
            ]}>
              {aiConsent ? <Feather name="check" size={13} color={colors.primaryForeground} /> : null}
            </View>
            <Text style={[styles.consentText, { color: colors.mutedForeground }]}>
              أوافق على إرسال الصورة والوصف إلى OpenAI عبر Replit للتحليل. يستهلك ذلك رصيد Replit، ولا يحفظ التطبيق الصورة.
            </Text>
          </Pressable>
          <ActionButton
            title="حلّل الصورة واستخرج الماكروز"
            onPress={() => void analyzeNutrition()}
            loading={isAnalyzing}
            disabled={isAnalyzing || !aiConsent || (!photoBase64 && !details.trim())}
            icon={<Feather name="zap" size={17} color={colors.primaryForeground} />}
            testID="analyze-food-nutrition"
          />
          {analysis ? (
            <View style={[styles.analysisResult, { backgroundColor: colors.muted }]}>
              <View style={styles.analysisStatusRow}>
                <SmallTag
                  label={
                    analysis.status === 'unreadable'
                      ? 'الصورة غير واضحة'
                        : analysis.sourceType === 'catalog'
                          ? 'مرجع غذائي ثابت · USDA'
                        : analysis.sourceType === 'estimate'
                        ? 'تقدير تقريبي · ثقة منخفضة'
                        : analysis.status === 'needs_details'
                          ? 'بيانات ناقصة · راجع الملصق'
                          : 'قراءة بمساعدة AI · راجع الملصق'
                  }
                  active={analysis.status === 'ready' && analysis.confidence === 'medium'}
                />
                <Text style={[styles.analysisBasis, { color: colors.mutedForeground }]}>لكل 100 {foodAmountUnit({ nutritionBasis: analysis.basis })}</Text>
              </View>
              <Text style={[styles.analysisNote, { color: colors.foreground }]}>{analysis.notes}</Text>
              {analysis.missingDetails.length > 0 ? (
                <Text style={[styles.analysisNote, { color: colors.destructive }]}>
                  المطلوب: {analysis.missingDetails.join('، ')}
                </Text>
              ) : null}
              {analysis.status !== 'unreadable' && editedAfterAnalysis && !selectedCatalogFood ? (
                <Text style={[styles.analysisNote, { color: colors.mutedForeground }]}>
                  عدّلت القيم يدويًا؛ لن تُنسب ثقة التحليل لهذه القيم.
                </Text>
              ) : null}
              {hasAiValues ? (
                <Text style={[styles.analysisNote, { color: colors.mutedForeground }]}>
                  تمت تعبئة الحقول أدناه للمراجعة فقط؛ لم تُحفظ بعد.
                </Text>
              ) : null}
            </View>
          ) : null}
          {catalogSearching ? (
            <View style={styles.catalogStatus}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={[styles.analysisNote, { color: colors.mutedForeground }]}>
                نبحث عن المنتج في المكتبتين السعودية والعالمية…
              </Text>
            </View>
          ) : null}
          {catalogMessage ? (
            <Text style={[styles.analysisNote, { color: colors.mutedForeground }]}>{catalogMessage}</Text>
          ) : null}
          {catalogMatches.length > 0 ? (
            <View style={styles.catalogMatches}>
              <Text style={[styles.catalogHeading, { color: colors.foreground }]}>مطابقات محتملة من Open Food Facts</Text>
              {catalogMatches.map((food, index) => {
                const isSelected = selectedCatalogFood?.id === food.id;
                const confidenceLabel = food.nutritionConfidence === 'high'
                  ? 'موثوق'
                  : food.nutritionConfidence === 'low'
                    ? 'ثقة منخفضة'
                    : 'راجع الملصق';
                const confidenceColor = food.nutritionConfidence === 'high'
                  ? colors.protein
                  : food.nutritionConfidence === 'low'
                    ? colors.destructive
                    : colors.carbs;
                return (
                  <Pressable
                    key={food.barcode || food.id}
                    accessibilityRole="button"
                    accessibilityLabel={`اختيار ${food.name}، ${confidenceLabel}`}
                    onPress={() => chooseCatalogFood(food)}
                    style={({ pressed }) => [
                      styles.catalogMatch,
                      {
                        backgroundColor: colors.card,
                        borderColor: isSelected ? colors.primary : colors.border,
                        opacity: pressed ? 0.75 : 1,
                      },
                    ]}
                    testID={`catalog-photo-match-${index + 1}`}
                  >
                    <View style={styles.catalogMatchTop}>
                      <Feather
                        name={isSelected ? 'check-circle' : 'plus-circle'}
                        size={18}
                        color={isSelected ? colors.primary : colors.mutedForeground}
                      />
                      <View style={styles.catalogMatchName}>
                        <Text style={[styles.catalogProductName, { color: colors.foreground }]}>{food.name}</Text>
                        <Text style={[styles.analysisBasis, { color: colors.mutedForeground }]}>
                          {food.brand || 'علامة غير محددة'} · لكل 100 {foodAmountUnit(food)}
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.catalogMacros, { color: colors.mutedForeground }]}>
                      {food.calories} سعرة · بروتين {food.protein}غ · كربوهيدرات {food.carbs}غ · دهون {food.fat}غ
                    </Text>
                    <View style={[styles.catalogConfidence, { backgroundColor: colors.muted }]}>
                      <Feather
                        name={food.nutritionConfidence === 'high' ? 'check-circle' : 'alert-triangle'}
                        size={12}
                        color={confidenceColor}
                      />
                      <Text style={[styles.catalogConfidenceText, { color: confidenceColor }]}>{confidenceLabel}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
          {selectedCatalogFood ? (
            <Text style={[styles.analysisNote, { color: colors.primary }]}>
              تم اختيار بيانات المكتبة. أكمل الكمية والوجبة ثم احفظ لإضافتها.
            </Text>
          ) : null}
        </Card>
        <Card style={styles.form}>
          <Field label="اسم المنتج" value={name} onChangeText={(value) => { cancelPendingAnalysis(); clearCatalogSelection(); setEditedAfterAnalysis(true); setName(value); }} placeholder="مثال: زبادي يوناني" maxLength={120} testID="manual-name" />
          <Field label="العلامة التجارية (اختياري)" value={brand} onChangeText={(value) => { cancelPendingAnalysis(); clearCatalogSelection(); setEditedAfterAnalysis(true); setBrand(value); }} placeholder="اسم الشركة" maxLength={120} testID="manual-brand" />
          <View style={styles.basisRow}>
            <Text style={[styles.basisLabel, { color: colors.foreground }]}>وحدة القياس</Text>
            <View style={styles.basisOptions} accessibilityRole="radiogroup">
              {(['100g', '100ml'] as const).map((option) => (
                <Pressable
                  key={option}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: basis === option, disabled: isAnalyzing }}
                  accessibilityLabel={option === '100g' ? '100 غرام' : '100 ملليلتر'}
                  disabled={isAnalyzing}
                  onPress={() => chooseBasis(option)}
                  testID={`manual-basis-${option}`}
                >
                  <SmallTag label={option === '100g' ? 'غرام' : 'مل'} active={basis === option} />
                </Pressable>
              ))}
            </View>
          </View>
          <Field
            label={`هذه القيم تخص كمية (${unit})`}
            value={referenceAmount}
            onChangeText={(value) => { markNumbersEdited(); setReferenceAmount(value); }}
            editable={!isAnalyzing}
            keyboardType="decimal-pad"
            placeholder="100"
            hint="مثال: إذا كتب الملصق 100 سعرة لكل 30 غ، اكتب 30 هنا. ليست الكمية التي أكلتها."
            testID="manual-reference-amount"
          />
          <Text style={[styles.basisLabel, { color: colors.foreground }]}>القيم للكمية المحددة</Text>
          <View style={styles.nutrients}>
            <Field label="السعرات" value={calories} onChangeText={(value) => { markNumbersEdited(); setCalories(value); }} editable={!isAnalyzing} keyboardType="decimal-pad" placeholder="0" testID="manual-calories" />
            <Field label="البروتين (غ)" value={protein} onChangeText={(value) => { markNumbersEdited(); setProtein(value); }} editable={!isAnalyzing} keyboardType="decimal-pad" placeholder="0" testID="manual-protein" />
            <Field label="الكربوهيدرات (غ)" value={carbs} onChangeText={(value) => { markNumbersEdited(); setCarbs(value); }} editable={!isAnalyzing} keyboardType="decimal-pad" placeholder="0" testID="manual-carbs" />
            <Field label="الدهون (غ)" value={fat} onChangeText={(value) => { markNumbersEdited(); setFat(value); }} editable={!isAnalyzing} keyboardType="decimal-pad" placeholder="0" testID="manual-fat" />
          </View>
          <View style={[styles.analysisResult, { backgroundColor: colors.muted }]} testID="manual-normalized-preview">
            {labelPreview.ok ? (
              <>
                <Text style={[styles.analysisNote, { color: colors.foreground }]}>
                  ما سنحفظه لكل 100 {unit}: {fmt(labelPreview.values.calories)} سعرة · بروتين {fmt(labelPreview.values.protein)}غ · كربوهيدرات {fmt(labelPreview.values.carbs)}غ · دهون {fmt(labelPreview.values.fat)}غ
                </Text>
                {consumedPreview ? (
                  <Text style={[styles.analysisNote, { color: colors.primary }]}>
                    ستُسجَّل لكميتك ({amount.trim()} {unit}): {fmt(consumedPreview.calories)} سعرة · بروتين {fmt(consumedPreview.protein)}غ · كربوهيدرات {fmt(consumedPreview.carbs)}غ · دهون {fmt(consumedPreview.fat)}غ
                  </Text>
                ) : null}
              </>
            ) : (
              <Text style={[styles.analysisNote, { color: labelPreview.error ? colors.destructive : colors.mutedForeground }]}>
                {labelPreview.error || 'أدخل القيم والكمية التي تخصها لنعرض القيم المحسوبة لكل 100.'}
              </Text>
            )}
          </View>
          <Field label={`الكمية التي أكلتها (${unit})`} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="100" testID="manual-grams" />
          <Field
            label="اسم الوجبة"
            value={meal}
            onChangeText={setMeal}
            placeholder="مثال: وجبة قبل التمرين"
            maxLength={32}
            testID="manual-meal-name"
          />
          <View style={styles.mealPicker}>
            {MEALS.map((option) => (
              <Pressable key={option} onPress={() => setMeal(option)} testID={`manual-meal-${option}`}>
                <SmallTag label={option} active={meal === option} />
              </Pressable>
            ))}
          </View>
          <ActionButton title={isAnalyzing ? 'انتظر انتهاء التحليل' : 'احفظ وأضف إلى يومي'} onPress={save} disabled={isAnalyzing} icon={<Feather name="check" size={17} color={colors.primaryForeground} />} testID="save-manual-food" />
        </Card>
          <Text style={[styles.hint, { color: colors.mutedForeground }]}>راجع الملصق الغذائي؛ قيم الذكاء الاصطناعي مساعدة وقد تكون تقديرية. تأكد من الكمية التي تخصها القيم ووحدتها (غ أو مل) قبل الحفظ.</Text>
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
  barcodeCard: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' },
  barcodeText: { flex: 1, textAlign: 'right', fontSize: 13, fontWeight: '700', marginHorizontal: 12 },
  aiCard: { gap: 13 },
  aiHeading: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  aiIcon: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  aiHeadingText: { flex: 1, alignItems: 'flex-end', gap: 4 },
  aiTitle: { fontSize: 14, fontWeight: '800', textAlign: 'right' },
  aiHint: { fontSize: 11, lineHeight: 17, textAlign: 'right', writingDirection: 'rtl' },
  photoActions: { flexDirection: 'row-reverse', gap: 9 },
  photoButton: { flex: 1, minHeight: 42, borderRadius: 13, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 10 },
  photoButtonText: { fontSize: 11, fontWeight: '700' },
  photoPreviewWrap: { alignSelf: 'flex-end', position: 'relative' },
  photoPreview: { width: 132, height: 132, borderRadius: 16 },
  removePhoto: { position: 'absolute', top: 5, left: 5, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  consentRow: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 9 },
  checkbox: { width: 19, height: 19, borderWidth: 1.5, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  consentText: { flex: 1, fontSize: 10, lineHeight: 16, textAlign: 'right', writingDirection: 'rtl' },
  analysisResult: { gap: 8, borderRadius: 14, padding: 12 },
  analysisStatusRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  analysisBasis: { fontSize: 10, fontWeight: '700' },
  analysisNote: { fontSize: 11, textAlign: 'right', writingDirection: 'rtl', lineHeight: 17 },
  catalogStatus: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  catalogMatches: { gap: 8 },
  catalogHeading: { fontSize: 12, fontWeight: '800', textAlign: 'right' },
  catalogMatch: { borderWidth: 1, borderRadius: 13, padding: 10, gap: 7 },
  catalogMatchTop: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  catalogMatchName: { flex: 1, alignItems: 'flex-end', gap: 3 },
  catalogProductName: { fontSize: 12, fontWeight: '800', textAlign: 'right' },
  catalogMacros: { fontSize: 10, lineHeight: 16, textAlign: 'right', writingDirection: 'rtl' },
  catalogConfidence: { flexDirection: 'row-reverse', alignItems: 'center', alignSelf: 'flex-end', gap: 5, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 5 },
  catalogConfidenceText: { fontSize: 10, fontWeight: '800' },
  form: { gap: 14 },
  nutrients: { gap: 12 },
  basisRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  basisLabel: { fontSize: 13, fontWeight: '700', textAlign: 'right' },
  basisOptions: { flexDirection: 'row-reverse', gap: 8 },
  mealPicker: { flexDirection: 'row-reverse', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  hint: { fontSize: 11, lineHeight: 17, textAlign: 'right', writingDirection: 'rtl' },
});
