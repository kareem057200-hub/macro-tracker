'use no memo';
import { tx, useUiLanguage, mealLabel , logicalStyle} from '@/lib/i18n';
import { useUnsavedWork } from '@/lib/app-updates';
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
import { ActivityIndicator, Alert, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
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
import { MAX_DIARY_AMOUNT, normalizeNutritionLabel } from '@/lib/nutrition-label';
import { defaultConsumedAmount } from '@/lib/package-quantity';
import {
  buildProductSearchQueries,
  createRequestGate,
  fieldsFromAnalysis,
  nutritionMetaForSave,
  productPhotoAnalysisPayload,
  rankProductMatches,
} from '@/lib/manual-food-analysis';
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
      return { ok: false, error: tx('أدخل أرقامًا صحيحة غير سالبة في حقول القيم.') };
    }
    parsed[k] = v;
  }
  const ref = parseDecimalInput(reference);
  if (ref === null || !(ref > 0)) return { ok: false, error: tx('الكمية التي تخصها القيم يجب أن تكون أكبر من صفر.') };
  try {
    return { ok: true, values: normalizeNutritionLabel(parsed, ref) };
  } catch (error) {
    return { ok: false, error: error instanceof Error && error.message ? error.message : tx('القيم لا تتناسب مع الكمية المحددة.') };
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
  return tx('تعذر تحليل الصورة الآن. تحقق من الاتصال وحاول مرة أخرى.');
}

export default function ManualFoodScreen() {
  useUiLanguage();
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
  const [frontPhotoUri, setFrontPhotoUri] = useState('');
  const [frontPhotoBase64, setFrontPhotoBase64] = useState('');
  const [labelPhotoUri, setLabelPhotoUri] = useState('');
  const [labelPhotoBase64, setLabelPhotoBase64] = useState('');
  const [photoPurpose, setPhotoPurpose] = useState<'front' | 'label'>('front');
  const [aiConsent, setAiConsent] = useState(false);
  const [analysis, setAnalysis] = useState<FoodNutritionAnalysis | null>(null);
  const [catalogMatches, setCatalogMatches] = useState<FoodProduct[]>([]);
  const [catalogSearching, setCatalogSearching] = useState(false);
  const [catalogMessage, setCatalogMessage] = useState('');
  const [saveError, setSaveError] = useState('');
  const [selectedCatalogFood, setSelectedCatalogFood] = useState<FoodProduct | null>(null);
  const [editedAfterAnalysis, setEditedAfterAnalysis] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  useUnsavedWork('manual-food', !!name.trim() || !!calories || !!details.trim() || !!frontPhotoUri || !!labelPhotoUri || !!analysis);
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

  const selectPhotoPurpose = (next: 'front' | 'label') => {
    if (next === photoPurpose) return;
    setPhotoPurpose(next);
  };

  const resetAfterPhotoChange = () => {
    setSaveError('');
    const analyzedProduct = analysis && !editedAfterAnalysis ? analysis : null;
    const selectedProduct = selectedCatalogFood;
    if (analyzedProduct || selectedProduct) {
      setCalories('');
      setProtein('');
      setCarbs('');
      setFat('');
      setBasis('100g');
      setReferenceAmount('100');
      setAmount('100');
      if (analyzedProduct && name.trim() === analyzedProduct.productName.trim() && !params.name) setName('');
      if (analyzedProduct && brand.trim() === analyzedProduct.brand.trim()) setBrand('');
      if (selectedProduct && name.trim() === selectedProduct.name.trim() && !params.name) setName('');
      if (selectedProduct && brand.trim() === selectedProduct.brand.trim()) setBrand('');
    }
    setEditedAfterAnalysis(false);
    setAnalysis(null);
    setCatalogMatches([]);
    setCatalogMessage('');
    setSelectedCatalogFood(null);
  };

  const removePhoto = (purpose: 'front' | 'label') => {
    cancelPendingAnalysis();
    if (purpose === 'front') {
      setFrontPhotoUri('');
      setFrontPhotoBase64('');
    } else {
      setLabelPhotoUri('');
      setLabelPhotoBase64('');
    }
    resetAfterPhotoChange();
  };

  const chooseBasis = (next: '100g' | '100ml') => {
    if (next === basis) return;
    setSaveError('');
    markNumbersEdited();
    setBasis(next);
  };

  const chooseCatalogFood = (food: FoodProduct) => {
    setSaveError('');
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
    setAmount(defaultConsumedAmount(food.packageQuantity, food.nutritionBasis ?? '100g'));
  };

  const choosePhoto = async (source: 'camera' | 'library') => {
    try {
      if (Platform.OS !== 'web') {
        const permission = source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          Alert.alert(
            tx('نحتاج إذنك'),
            source === 'camera'
              ? photoPurpose === 'front'
                ? tx('اسمح باستخدام الكاميرا لتصوير واجهة المنتج.')
                : tx('اسمح باستخدام الكاميرا لتصوير ملصق التغذية.')
              : photoPurpose === 'front'
                ? tx('اسمح باختيار صورة واجهة المنتج من مكتبة الصور.')
                : tx('اسمح باختيار صورة الملصق من مكتبة الصور.'),
          );
          return;
        }
      }

      const result = source === 'camera'
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
      const asset = result.assets?.[0];
      if (result.canceled || !asset) return;

      const isLabelPhoto = photoPurpose === 'label';
      const firstWidth = isLabelPhoto ? 1800 : 1400;
      let optimized = await ImageManipulator.manipulateAsync(
        asset.uri,
        [{ resize: { width: Math.min(asset.width || firstWidth, firstWidth) } }],
        { compress: isLabelPhoto ? 0.72 : 0.62, format: ImageManipulator.SaveFormat.JPEG, base64: true },
      );
      if (!optimized.base64) throw new Error('Image processing did not return image data');
      if (optimized.base64.length > 4_000_000) {
        optimized = await ImageManipulator.manipulateAsync(
          asset.uri,
          [{ resize: { width: Math.min(asset.width || 1400, isLabelPhoto ? 1400 : 900) } }],
          { compress: isLabelPhoto ? 0.55 : 0.45, format: ImageManipulator.SaveFormat.JPEG, base64: true },
        );
      }
      if (optimized.base64 && optimized.base64.length > 4_000_000) {
        optimized = await ImageManipulator.manipulateAsync(
          asset.uri,
          [{ resize: { width: Math.min(asset.width || 1000, isLabelPhoto ? 1000 : 700) } }],
          { compress: 0.4, format: ImageManipulator.SaveFormat.JPEG, base64: true },
        );
      }
      if (!optimized.base64 || optimized.base64.length > 4_000_000) {
        Alert.alert(tx('الصورة كبيرة'), tx('اختر صورة أصغر أو صوّر الملصق عن قرب.'));
        return;
      }

      cancelPendingAnalysis();
      if (photoPurpose === 'front') {
        setFrontPhotoUri(optimized.uri);
        setFrontPhotoBase64(optimized.base64);
      } else {
        setLabelPhotoUri(optimized.uri);
        setLabelPhotoBase64(optimized.base64);
      }
      resetAfterPhotoChange();
    } catch {
      Alert.alert(tx('تعذر فتح الصورة'), tx('تحقق من أذونات الكاميرا والصور ثم حاول مرة أخرى.'));
    }
  };

  const searchCatalogByName = async (searchName: string, searchBrand: string, token: number) => {
    const queries = buildProductSearchQueries(searchName, searchBrand);
    if (queries.length === 0) {
      setCatalogMessage(tx('اكتب اسم المنتج أو العلامة للبحث في المكتبة.'));
      return;
    }

    setCatalogSearching(true);
    setCatalogMessage('');
    setCatalogMatches([]);
    try {
      const searches = await Promise.allSettled(
        queries.flatMap((query) => [
          searchFoods(query, 1, 'saudi'),
          searchFoods(query, 1, 'global'),
        ]),
      );
      if (!gateRef.current.isCurrent(token)) return;
      const successfulSearches = searches.filter((result) => result.status === 'fulfilled');
      const foundProducts = searches.flatMap((result) =>
        result.status === 'fulfilled' ? result.value.foods : [],
      );
      const completeProducts = rankProductMatches(
        foundProducts.filter(isCompleteFood),
        searchName,
        searchBrand,
      ).slice(0, 6);
      setCatalogMatches(completeProducts);
      cacheProductResults(completeProducts);
      setCatalogMessage(successfulSearches.length === 0
        ? tx('تعذر الاتصال بمكتبة المنتجات. تحقق من الإنترنت وحاول البحث مرة أخرى.')
        : completeProducts.length > 0
          ? tx('هذه نتائج محتملة من مكتبة المنتجات؛ طابق الاسم والعلامة والحجم قبل اختيارها.')
          : tx('لم نجد منتجًا ببيانات غذائية مكتملة. جرّب الاسم المختصر أو امسح الباركود.'));
    } catch {
      if (!gateRef.current.isCurrent(token)) return;
      setCatalogMessage(tx('تعذر الاتصال بمكتبة المنتجات. تحقق من الإنترنت وحاول البحث مرة أخرى.'));
    } finally {
      if (gateRef.current.isCurrent(token)) setCatalogSearching(false);
    }
  };

  const retryProductSearch = async () => {
    const searchName = name.trim();
    if (!searchName) {
      setCatalogMessage(tx('اكتب اسم المنتج لإعادة البحث في الويب والمكتبة.'));
      return;
    }
    if (!aiConsent) {
      Alert.alert(tx('التحليل الذكي'), tx('فعّل موافقة التحليل الذكي أولًا.'));
      return;
    }

    const token = gateRef.current.next();
    setAnalyzing(true);
    setCatalogSearching(false);
    setCatalogMatches([]);
    setCatalogMessage('');
    setSelectedCatalogFood(null);
    setAnalysis(null);
    setEditedAfterAnalysis(false);
    setCalories('');
    setProtein('');
    setCarbs('');
    setFat('');
    try {
      const result = await analyzeMutation.mutateAsync({
        data: {
          sessionConsent: true,
          identificationOnly: true,
          productName: searchName,
          brand: brand.trim(),
          details: '',
        },
      });
      if (!gateRef.current.isCurrent(token)) return;
      const next = fieldsFromAnalysis(result, { name: searchName, brand, calories: '', protein: '', carbs: '', fat: '', basis });
      setAnalysis(result);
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
      await searchCatalogByName(next.name, next.brand, token);
    } catch (error) {
      if (!gateRef.current.isCurrent(token)) return;
      setAnalyzing(false);
      setCatalogSearching(false);
      Alert.alert(tx('تعذر البحث'), readAiError(error));
    }
  };

  const analyzeNutrition = async () => {
    if (!aiConsent) {
      Alert.alert(tx('التحليل الذكي'), tx('فعّل موافقة التحليل الذكي أولًا.'));
      return;
    }
    if (!frontPhotoBase64 && !labelPhotoBase64 && !details.trim()) {
      Alert.alert(tx('أضف معلومات للتحليل'), tx('صوّر ملصق التغذية أو اكتب تفاصيل المنتج ومكوناته والكمية.'));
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
          ...productPhotoAnalysisPayload(frontPhotoBase64, labelPhotoBase64),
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

      if (frontPhotoBase64 && next.name.trim()) {
        await searchCatalogByName(next.name, next.brand, token);
      }
    } catch (error) {
      if (!gateRef.current.isCurrent(token)) return;
      setAnalyzing(false);
      setCatalogSearching(false);
      Alert.alert(tx('تعذر التحليل'), readAiError(error));
    }
  };

  const reportSaveError = (title: string, message: string) => {
    setSaveError(message);
    if (Platform.OS !== 'web') Alert.alert(title, message);
  };

  const save = () => {
    if (savingRef.current) return;
    setSaveError('');
    if (analyzing || analyzeMutation.isPending) {
      return reportSaveError(tx('التحليل جارٍ'), tx('انتظر حتى ينتهي التحليل وراجع القيم قبل الحفظ.'));
    }
    if ([calories, protein, carbs, fat].some((value) => !value.trim())) {
      return reportSaveError(tx('الماكروز ناقصة'), tx('أدخل السعرات والبروتين والكربوهيدرات والدهون، ثم راجعها قبل الحفظ.'));
    }
    const values = [calories, protein, carbs, fat, amount].map((raw) => parseDecimalInput(raw) ?? Number.NaN);
    let per100 = { calories: values[0], protein: values[1], carbs: values[2], fat: values[3] };
    if (!name.trim()) return reportSaveError(tx('اسم المنتج مطلوب'), tx('اكتب اسم المنتج أولًا.'));
    if (!meal.trim()) return reportSaveError(tx('اسم الوجبة مطلوب'), tx('اكتب اسمًا للوجبة أو اختر أحد الخيارات.'));
    if (values.some((value) => !Number.isFinite(value) || value < 0) || values[4] <= 0 || values[4] > MAX_DIARY_AMOUNT) {
      return reportSaveError(tx('تحقق من القيم'), tx('أدخل أرقامًا صحيحة، والكمية يجب أن تكون من 1 إلى 10000 غ أو مل.'));
    }
    if (!selectedCatalogFood) {
      if (!labelPreview.ok) return reportSaveError(tx('تحقق من قيم الملصق'), labelPreview.error || tx('راجع القيم والكمية المحددة.'));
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
        fiber: editedAfterAnalysis ? undefined : analysis?.fiber ?? undefined,
        sugar: editedAfterAnalysis ? undefined : analysis?.sugar ?? undefined,
        sodium: editedAfterAnalysis ? undefined : analysis?.sodium ?? undefined,
        potassium: editedAfterAnalysis ? undefined : analysis?.potassium ?? undefined,
        nutritionBasis: basis,
        nutritionConfidence: meta.nutritionConfidence,
        nutritionIsApproximate: meta.nutritionIsApproximate,
        nutritionConfidenceReason: meta.nutritionConfidenceReason,
        barcode: typeof params.barcode === 'string' ? params.barcode : undefined,
        nutritionComplete: true,
        source: 'manual',
        sourceId: editedAfterAnalysis ? undefined : analysis?.sourceId,
        sourceUrl: editedAfterAnalysis ? undefined : analysis?.sourceUrl,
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
  const packageSizes = [...new Set(catalogMatches.map((food) => food.packageQuantity?.trim()).filter(Boolean))];
  const hasDifferentPackageSizes = packageSizes.length > 1;

  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;
  return (
    <View style={logicalStyle([styles.screen, { backgroundColor: colors.background }])}>
      <View style={logicalStyle([styles.modalHeader, { paddingTop: topInset + 8 }])}>
        <Pressable onPress={() => router.back()} style={logicalStyle(styles.close)} accessibilityLabel={tx('إغلاق')}>
          <Feather name="x" size={21} color={colors.foreground} />
        </Pressable>
        <Text style={logicalStyle([styles.headerTitle, { color: colors.foreground }])}>{tx('منتج جديد')}</Text>
      </View>
      <KeyboardAwareScrollViewCompat
        style={logicalStyle(styles.screen)}
        contentContainerStyle={[styles.content, { paddingBottom: bottomInset + 30 }]}
        bottomOffset={70}
        keyboardShouldPersistTaps="handled"
      >
        <Heading
          title={params.name ? tx('أكمل بيانات المنتج') : tx('أضف بيانات المنتج')}
          subtitle={params.name
            ? tx('بيانات الماكروز ناقصة؛ انقلها من الملصق لأي كمية مكتوبة عليه.')
            : tx('انقل القيم كما في الملصق لأي كمية (30 غ، حصة 200 مل...) أو استخدم المساعدة الذكية.')}
        />
        {params.barcode ? (
          <Card style={logicalStyle(styles.barcodeCard)}>
            <Feather name="maximize" size={17} color={colors.accentForeground} />
            <Text style={logicalStyle([styles.barcodeText, { color: colors.foreground }])}>{params.barcode}</Text>
            <SmallTag label={tx('باركود')} active />
          </Card>
        ) : null}
        <Card style={logicalStyle(styles.aiCard)}>
          <View style={logicalStyle(styles.aiHeading)}>
            <View style={logicalStyle([styles.aiIcon, { backgroundColor: colors.muted }])}>
              <Feather name="zap" size={17} color={colors.primary} />
            </View>
            <View style={logicalStyle(styles.aiHeadingText)}>
              <Text style={logicalStyle([styles.aiTitle, { color: colors.foreground }])}>{tx('تعرّف على المنتج أو اقرأ الملصق')}</Text>
              <Text style={logicalStyle([styles.aiHint, { color: colors.mutedForeground }])}>
                {tx('أضف صورة الواجهة والملصق معًا لتحليل أدق. نقرأ الملصق أولًا، ونبحث عن المنتج في المكتبة والويب عند الحاجة؛ راجع الحجم والقيم والمصدر قبل الحفظ.')}</Text>
            </View>
          </View>
          <View style={logicalStyle(styles.photoSlots)}>
            {([
              { purpose: 'front', uri: frontPhotoUri, label: tx('واجهة المنتج') },
              { purpose: 'label', uri: labelPhotoUri, label: tx('ملصق التغذية') },
            ] as const).map((slot) => (
              <Pressable
                key={slot.purpose}
                accessibilityRole="button"
                accessibilityLabel={slot.label}
                onPress={() => selectPhotoPurpose(slot.purpose)}
                style={logicalStyle([
                  styles.photoSlot,
                  {
                    borderColor: photoPurpose === slot.purpose ? colors.primary : colors.border,
                    backgroundColor: colors.muted,
                  },
                ])}
                testID={`food-photo-slot-${slot.purpose}`}
              >
                {slot.uri ? (
                  <View style={logicalStyle(styles.photoPreviewWrap)}>
                    <Image source={{ uri: slot.uri }} style={logicalStyle(styles.photoPreview)} contentFit="cover" />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={slot.purpose === 'front' ? tx('إزالة صورة الواجهة') : tx('إزالة صورة الملصق')}
                      onPress={() => removePhoto(slot.purpose)}
                      style={logicalStyle([styles.removePhoto, { backgroundColor: colors.card }])}
                    >
                      <Feather name="x" size={17} color={colors.destructive} />
                    </Pressable>
                  </View>
                ) : (
                  <View style={logicalStyle([styles.photoPlaceholder, { backgroundColor: colors.card }])}>
                    <Feather name={slot.purpose === 'front' ? 'package' : 'list'} size={20} color={colors.primary} />
                    <Text style={logicalStyle([styles.photoPlaceholderText, { color: colors.mutedForeground }])}>
                      {tx('أضف صورة')}
                    </Text>
                  </View>
                )}
                <Text style={logicalStyle([styles.photoSlotLabel, { color: colors.foreground }])}>{slot.label}</Text>
              </Pressable>
            ))}
          </View>
          <View style={logicalStyle(styles.photoModes)} accessibilityRole="radiogroup">
            {([
              { value: 'front', label: tx('واجهة المنتج') },
              { value: 'label', label: tx('ملصق التغذية') },
            ] as const).map((option) => {
              const active = photoPurpose === option.value;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  onPress={() => selectPhotoPurpose(option.value)}
                  style={logicalStyle([
                    styles.photoModeButton,
                    { backgroundColor: active ? colors.primary : colors.muted },
                  ])}
                  testID={`food-photo-purpose-${option.value}`}
                >
                  <Text style={logicalStyle([
                    styles.photoModeText,
                    { color: active ? colors.primaryForeground : colors.foreground },
                  ])}>{option.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={logicalStyle(styles.photoActions)}>
            <Pressable
              accessibilityRole="button"
              onPress={() => void choosePhoto('camera')}
              style={logicalStyle([styles.photoButton, { backgroundColor: colors.muted }])}
              testID="food-photo-camera"
            >
              <Feather name="camera" size={16} color={colors.primary} />
              <Text style={logicalStyle([styles.photoButtonText, { color: colors.foreground }])}>
                {photoPurpose === 'front' ? tx('صوّر واجهة المنتج') : tx('صوّر جدول التغذية')}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => void choosePhoto('library')}
              style={logicalStyle([styles.photoButton, { backgroundColor: colors.muted }])}
              testID="food-photo-library"
            >
              <Feather name="image" size={16} color={colors.primary} />
              <Text style={logicalStyle([styles.photoButtonText, { color: colors.foreground }])}>
                {photoPurpose === 'front' ? tx('اختر صورة الواجهة') : tx('أرفق صورة الملصق')}
              </Text>
            </Pressable>
          </View>
          <Field
            label={tx('تفاصيل إضافية (اختياري مع الصورة)')}
            value={details}
            onChangeText={value => { cancelPendingAnalysis(); setDetails(value); setAnalysis(null); }}
            placeholder={tx('مثال: الحصة 170 غ، أو مكونات الوجبة وكمياتها')}
            multiline
            maxLength={1200}
            testID="food-ai-details"
          />
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: aiConsent }}
            onPress={() => setAiConsent((value) => !value)}
            style={logicalStyle(styles.consentRow)}
            testID="food-ai-consent"
          >
            <View style={logicalStyle([
              styles.checkbox,
              { borderColor: aiConsent ? colors.primary : colors.border, backgroundColor: aiConsent ? colors.primary : colors.card },
            ])}>
              {aiConsent ? <Feather name="check" size={13} color={colors.primaryForeground} /> : null}
            </View>
            <Text style={logicalStyle([styles.consentText, { color: colors.mutedForeground }])}>
              {tx('أسمح بتحليل الصور أو التفاصيل لهذه الجلسة عبر OpenAI من خلال Replit. عند الحاجة يُرسل اسم المنتج وعلامته فقط إلى Brave للبحث على الويب؛ لا تُحفظ الصور في حسابك، وقد يستخدم التحليل والبحث رصيد Replit.')}</Text>
          </Pressable>
          <ActionButton
            title={frontPhotoBase64 && labelPhotoBase64
              ? tx('حلّل الصورتين واستخرج الماكروز')
              : frontPhotoBase64 && !labelPhotoBase64
                ? tx('ابحث عن المنتج')
                : tx('حلّل الصورة واستخرج الماكروز')}
            onPress={() => void analyzeNutrition()}
            loading={isAnalyzing}
            disabled={isAnalyzing || !aiConsent || (!frontPhotoBase64 && !labelPhotoBase64 && !details.trim())}
            icon={<Feather name="zap" size={17} color={colors.primaryForeground} />}
            testID="analyze-food-nutrition"
          />
          {analysis ? (
            <View style={logicalStyle([styles.analysisResult, { backgroundColor: colors.muted }])}>
              <View style={logicalStyle(styles.analysisStatusRow)}>
                <SmallTag
                  label={
                    analysis.status === 'unreadable'
                      ? tx('الصورة غير واضحة')
                        : analysis.sourceType === 'catalog'
                          ? tx('مرجع غذائي ثابت · USDA')
                        : analysis.sourceType === 'estimate'
                        ? tx('تقدير تقريبي · ثقة منخفضة')
                        : analysis.sourceType === 'web'
                          ? tx('مصدر ويب · راجع المطابقة')
                        : analysis.status === 'needs_details'
                          ? tx('بيانات ناقصة · راجع الملصق')
                          : tx('قراءة بمساعدة AI · راجع الملصق')
                  }
                  active={analysis.status === 'ready' && analysis.confidence === 'medium'}
                />
                <Text style={logicalStyle([styles.analysisBasis, { color: colors.mutedForeground }])}>{tx('لكل 100 ')}{foodAmountUnit({ nutritionBasis: analysis.basis })}</Text>
              </View>
              <Text style={logicalStyle([styles.analysisNote, { color: colors.foreground }])}>{analysis.notes}</Text>
              {analysis.missingDetails.length > 0 ? (
                <Text style={logicalStyle([styles.analysisNote, { color: colors.destructive }])}>
                  {tx('المطلوب: ')}{analysis.missingDetails.join(tx('، '))}
                </Text>
              ) : null}
              {analysis.webSources?.length ? (
                <View style={logicalStyle(styles.webSources)}>
                  <Text style={logicalStyle([styles.catalogHeading, { color: colors.foreground }])}>{tx('مصادر ويب للمنتج')}</Text>
                  {analysis.webSources.map((source) => (
                    <Pressable
                      key={source.url}
                      accessibilityRole="link"
                      onPress={() => {
                        void Linking.openURL(source.url).catch(() =>
                          Alert.alert(tx('تعذر فتح الرابط'), tx('تحقق من الاتصال ثم حاول مرة أخرى.')),
                        );
                      }}
                      style={logicalStyle([styles.webSource, { backgroundColor: colors.card }])}
                    >
                      <View style={logicalStyle(styles.webSourceTitleRow)}>
                        <Feather name="external-link" size={13} color={colors.primary} />
                        <Text style={logicalStyle([styles.webSourceTitle, { color: colors.primary }])}>{source.title}</Text>
                      </View>
                      <Text style={logicalStyle([styles.analysisNote, { color: colors.mutedForeground }])}>{source.snippet}</Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
              {analysis.status !== 'unreadable' && editedAfterAnalysis && !selectedCatalogFood ? (
                <Text style={logicalStyle([styles.analysisNote, { color: colors.mutedForeground }])}>
                  {tx('عدّلت القيم يدويًا؛ لن تُنسب ثقة التحليل لهذه القيم.')}</Text>
              ) : null}
              {hasAiValues ? (
                <Text style={logicalStyle([styles.analysisNote, { color: colors.mutedForeground }])}>
                  {tx('تمت تعبئة الحقول أدناه للمراجعة فقط؛ لم تُحفظ بعد.')}</Text>
              ) : null}
            </View>
          ) : null}
          {catalogSearching ? (
            <View style={logicalStyle(styles.catalogStatus)}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={logicalStyle([styles.analysisNote, { color: colors.mutedForeground }])}>
                {tx('نبحث عن المنتج في المكتبتين السعودية والعالمية…')}</Text>
            </View>
          ) : null}
          {catalogMessage ? (
            <Text style={logicalStyle([styles.analysisNote, { color: colors.mutedForeground }])}>{catalogMessage}</Text>
          ) : null}
          {frontPhotoBase64 && name.trim() ? (
            <Pressable
              accessibilityRole="button"
              disabled={catalogSearching || isAnalyzing}
              onPress={() => void retryProductSearch()}
              style={logicalStyle([
                styles.photoButton,
                styles.catalogRetry,
                { backgroundColor: colors.muted, opacity: catalogSearching || isAnalyzing ? 0.6 : 1 },
              ])}
              testID="retry-product-search"
            >
              <Feather name="search" size={16} color={colors.primary} />
              <Text style={logicalStyle([styles.photoButtonText, { color: colors.foreground }])}>
                {tx('أعد البحث في الويب والمكتبة')}
              </Text>
            </Pressable>
          ) : null}
          {catalogMatches.length > 0 ? (
            <View style={logicalStyle(styles.catalogMatches)}>
              <Text style={logicalStyle([styles.catalogHeading, { color: colors.foreground }])}>{tx('مطابقات محتملة من Open Food Facts')}</Text>
              {hasDifferentPackageSizes ? (
                <Text style={logicalStyle([styles.analysisNote, { color: colors.primary }])}>
                  {tx('وجدنا أحجام عبوات مختلفة. اختر الحجم المطابق لمنتجك؛ ستُجهّز كمية العبوة تلقائيًا إذا كان وزنها واضحًا.')}</Text>
              ) : null}
              {catalogMatches.map((food, index) => {
                const isSelected = selectedCatalogFood?.id === food.id;
                const confidenceLabel = food.nutritionConfidence === 'high'
                  ? tx('موثوق')
                  : food.nutritionConfidence === 'low'
                    ? tx('ثقة منخفضة')
                    : tx('راجع الملصق');
                const confidenceColor = food.nutritionConfidence === 'high'
                  ? colors.protein
                  : food.nutritionConfidence === 'low'
                    ? colors.destructive
                    : colors.carbs;
                return (
                  <Pressable
                    key={food.barcode || food.id}
                    accessibilityRole="button"
                    accessibilityLabel={tx('اختيار {0}، {1}', food.name, confidenceLabel)}
                    onPress={() => chooseCatalogFood(food)}
                    style={logicalStyle(({ pressed }) => [
                      styles.catalogMatch,
                      {
                        backgroundColor: colors.card,
                        borderColor: isSelected ? colors.primary : colors.border,
                        opacity: pressed ? 0.75 : 1,
                      },
                    ])}
                    testID={`catalog-photo-match-${index + 1}`}
                  >
                    <View style={logicalStyle(styles.catalogMatchTop)}>
                      <Feather
                        name={isSelected ? 'check-circle' : 'plus-circle'}
                        size={18}
                        color={isSelected ? colors.primary : colors.mutedForeground}
                      />
                      <View style={logicalStyle(styles.catalogMatchName)}>
                        <Text style={logicalStyle([styles.catalogProductName, { color: colors.foreground }])}>{food.name}</Text>
                        <Text style={logicalStyle([styles.analysisBasis, { color: colors.mutedForeground }])}>
                          {food.brand || tx('علامة غير محددة')} {food.packageQuantity
                            ? tx(' · حجم العبوة: {0}', food.packageQuantity)
                            : tx(' · حجم العبوة غير مسجل')} {tx(' · لكل 100 ')}{foodAmountUnit(food)}
                        </Text>
                      </View>
                    </View>
                    <Text style={logicalStyle([styles.catalogMacros, { color: colors.mutedForeground }])}>
                      {food.calories} {tx(' سعرة · بروتين ')}{food.protein}{tx('غ · كربوهيدرات ')}{food.carbs}{tx('غ · دهون ')}{food.fat}{tx('غ')}</Text>
                    <View style={logicalStyle([styles.catalogConfidence, { backgroundColor: colors.muted }])}>
                      <Feather
                        name={food.nutritionConfidence === 'high' ? 'check-circle' : 'alert-triangle'}
                        size={12}
                        color={confidenceColor}
                      />
                      <Text style={logicalStyle([styles.catalogConfidenceText, { color: confidenceColor }])}>{confidenceLabel}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
          {selectedCatalogFood ? (
            <Text style={logicalStyle([styles.analysisNote, { color: colors.primary }])}>
              {selectedCatalogFood.packageQuantity
                ? tx('تم اختيار بيانات المكتبة. عُبئت كمية العبوة إن أمكن؛ عدّلها إذا أكلت جزءًا منها.')
                : tx('تم اختيار بيانات المكتبة. لم يتضح وزن العبوة؛ أدخل الكمية التي أكلتها قبل الحفظ.')}</Text>
          ) : null}
        </Card>
        <Card style={logicalStyle(styles.form)}>
          <Field label={tx('اسم المنتج')} value={name} onChangeText={(value) => { setSaveError(''); cancelPendingAnalysis(); clearCatalogSelection(); setEditedAfterAnalysis(true); setName(value); }} placeholder={tx('مثال: زبادي يوناني')} maxLength={120} testID="manual-name" />
          <Field label={tx('العلامة التجارية (اختياري)')} value={brand} onChangeText={(value) => { cancelPendingAnalysis(); clearCatalogSelection(); setEditedAfterAnalysis(true); setBrand(value); }} placeholder={tx('اسم الشركة')} maxLength={120} testID="manual-brand" />
          <View style={logicalStyle(styles.basisRow)}>
            <Text style={logicalStyle([styles.basisLabel, { color: colors.foreground }])}>{tx('وحدة القياس')}</Text>
            <View style={logicalStyle(styles.basisOptions)} accessibilityRole="radiogroup">
              {(['100g', '100ml'] as const).map((option) => (
                <Pressable
                  key={option}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: basis === option, disabled: isAnalyzing }}
                  accessibilityLabel={option === '100g' ? tx('100 غرام') : tx('100 ملليلتر')}
                  disabled={isAnalyzing}
                  onPress={() => chooseBasis(option)}
                  testID={`manual-basis-${option}`}
                >
                  <SmallTag label={option === '100g' ? tx('غرام') : tx('مل')} active={basis === option} />
                </Pressable>
              ))}
            </View>
          </View>
          <Field
            label={tx('هذه القيم تخص كمية ({0})', unit)}
            value={referenceAmount}
            onChangeText={(value) => { setSaveError(''); markNumbersEdited(); setReferenceAmount(value); }}
            editable={!isAnalyzing}
            keyboardType="decimal-pad"
            placeholder="100"
            hint={tx('مثال: إذا كتب الملصق 100 سعرة لكل 30 غ، اكتب 30 هنا. ليست الكمية التي أكلتها.')}
            testID="manual-reference-amount"
          />
          <Text style={logicalStyle([styles.basisLabel, { color: colors.foreground }])}>{tx('القيم للكمية المحددة')}</Text>
          <View style={logicalStyle(styles.nutrients)}>
            <Field label={tx('السعرات')} value={calories} onChangeText={(value) => { setSaveError(''); markNumbersEdited(); setCalories(value); }} editable={!isAnalyzing} keyboardType="decimal-pad" placeholder="0" testID="manual-calories" />
            <Field label={tx('البروتين (غ)')} value={protein} onChangeText={(value) => { setSaveError(''); markNumbersEdited(); setProtein(value); }} editable={!isAnalyzing} keyboardType="decimal-pad" placeholder="0" testID="manual-protein" />
            <Field label={tx('الكربوهيدرات (غ)')} value={carbs} onChangeText={(value) => { setSaveError(''); markNumbersEdited(); setCarbs(value); }} editable={!isAnalyzing} keyboardType="decimal-pad" placeholder="0" testID="manual-carbs" />
            <Field label={tx('الدهون (غ)')} value={fat} onChangeText={(value) => { setSaveError(''); markNumbersEdited(); setFat(value); }} editable={!isAnalyzing} keyboardType="decimal-pad" placeholder="0" testID="manual-fat" />
          </View>
          <View style={logicalStyle([styles.analysisResult, { backgroundColor: colors.muted }])} testID="manual-normalized-preview">
            {labelPreview.ok ? (
              <>
                <Text style={logicalStyle([styles.analysisNote, { color: colors.foreground }])}>
                  {tx('ما سنحفظه لكل 100 ')}{unit}: {fmt(labelPreview.values.calories)} {tx(' سعرة · بروتين ')}{fmt(labelPreview.values.protein)}{tx('غ · كربوهيدرات ')}{fmt(labelPreview.values.carbs)}{tx('غ · دهون ')}{fmt(labelPreview.values.fat)}{tx('غ')}</Text>
                {consumedPreview ? (
                  <Text style={logicalStyle([styles.analysisNote, { color: colors.primary }])}>
                    {tx('ستُسجَّل لكميتك (')}{amount.trim()} {unit}): {fmt(consumedPreview.calories)} {tx(' سعرة · بروتين ')}{fmt(consumedPreview.protein)}{tx('غ · كربوهيدرات ')}{fmt(consumedPreview.carbs)}{tx('غ · دهون ')}{fmt(consumedPreview.fat)}{tx('غ')}</Text>
                ) : null}
              </>
            ) : (
              <Text style={logicalStyle([styles.analysisNote, { color: labelPreview.error ? colors.destructive : colors.mutedForeground }])}>
                {labelPreview.error || tx('أدخل القيم والكمية التي تخصها لنعرض القيم المحسوبة لكل 100.')}
              </Text>
            )}
          </View>
          <Field
            label={tx('الكمية التي أكلتها ({0})', unit)}
            value={amount}
            onChangeText={(value) => { setSaveError(''); setAmount(value); }}
            keyboardType="decimal-pad"
            placeholder={selectedCatalogFood ? tx('أدخل الوزن') : '100'}
            hint={selectedCatalogFood && !amount
              ? tx('لم يتضح وزن العبوة؛ اكتب عدد الغرامات أو الملليلترات التي أكلتها.')
              : undefined}
            testID="manual-grams"
          />
          <Field
            label={tx('اسم الوجبة')}
            value={meal}
            onChangeText={(value) => { setSaveError(''); setMeal(value); }}
            placeholder={tx('مثال: وجبة قبل التمرين')}
            maxLength={32}
            testID="manual-meal-name"
          />
          <View style={logicalStyle(styles.mealPicker)}>
            {MEALS.map((option) => (
              <Pressable key={option} onPress={() => { setSaveError(''); setMeal(option); }} testID={`manual-meal-${option}`}>
                <SmallTag label={mealLabel(option)} active={meal === option} />
              </Pressable>
            ))}
          </View>
          {saveError ? <Text accessibilityLiveRegion="polite" style={logicalStyle([styles.saveError, { color: colors.destructive }])} testID="manual-save-error">{saveError}</Text> : null}
          <ActionButton title={isAnalyzing ? tx('انتظر انتهاء التحليل') : tx('احفظ وأضف إلى يومي')} onPress={save} disabled={isAnalyzing} icon={<Feather name="check" size={17} color={colors.primaryForeground} />} testID="save-manual-food" />
        </Card>
          <Text style={logicalStyle([styles.hint, { color: colors.mutedForeground }])}>{tx('راجع الملصق الغذائي؛ قيم الذكاء الاصطناعي مساعدة وقد تكون تقديرية. تأكد من الكمية التي تخصها القيم ووحدتها (غ أو مل) قبل الحفظ.')}</Text>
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
  photoModes: { flexDirection: 'row-reverse', gap: 8 },
  photoModeButton: { flex: 1, minHeight: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  photoModeText: { fontSize: 12, fontWeight: '800', textAlign: 'center' },
  photoButton: { flex: 1, minHeight: 42, borderRadius: 13, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 10 },
  catalogRetry: { alignSelf: 'stretch', flex: 0 },
  photoButtonText: { fontSize: 11, fontWeight: '700' },
  photoSlots: { flexDirection: 'row-reverse', gap: 8 },
  photoSlot: { flex: 1, minWidth: 0, alignItems: 'center', gap: 7, borderWidth: 1, borderRadius: 14, padding: 8 },
  photoPreviewWrap: { position: 'relative' },
  photoPreview: { width: 118, height: 118, borderRadius: 12 },
  photoPlaceholder: { width: 118, height: 118, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 7 },
  photoPlaceholderText: { fontSize: 10, fontWeight: '700' },
  photoSlotLabel: { fontSize: 11, fontWeight: '800', textAlign: 'center' },
  removePhoto: { position: 'absolute', top: 5, left: 5, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  consentRow: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 9 },
  checkbox: { width: 19, height: 19, borderWidth: 1.5, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  consentText: { flex: 1, fontSize: 10, lineHeight: 16, textAlign: 'right', writingDirection: 'rtl' },
  analysisResult: { gap: 8, borderRadius: 14, padding: 12 },
  analysisStatusRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  analysisBasis: { fontSize: 10, fontWeight: '700' },
  analysisNote: { fontSize: 11, textAlign: 'right', writingDirection: 'rtl', lineHeight: 17 },
  webSources: { gap: 8 },
  webSource: { borderRadius: 11, padding: 9, gap: 6 },
  webSourceTitleRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6 },
  webSourceTitle: { flex: 1, fontSize: 11, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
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
  saveError: { fontSize: 12, lineHeight: 18, fontWeight: '700', textAlign: 'right', writingDirection: 'rtl' },
});
