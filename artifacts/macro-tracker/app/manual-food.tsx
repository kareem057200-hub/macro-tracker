'use no memo';
import { tx, useUiLanguage, mealLabel , logicalStyle} from '@/lib/i18n';
import { useUnsavedWork } from '@/lib/app-updates';
import { Feather } from '@/components/SafeFeather';
import * as Haptics from 'expo-haptics';
import { useAuth } from '@clerk/expo';
import {
  useConfirmVerifiedFoodProduct,
  useAnalyzeFoodNutrition,
  type FoodNutritionAnalysis,
} from '@workspace/api-client-react';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { AppText as Text } from '@/components/AppTypography';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { ActionButton, Card, Field, Heading, SmallTag } from '@/components/MacroUI';
import { useMacro, type MealName } from '@/context/MacroContext';
import { useRamadanMode } from '@/context/RamadanModeContext';
import {
  foodAmountUnit,
  searchFoods,
  type FoodProduct,
  type FoodSearchProduct,
} from '@/lib/foods';
import { useColors } from '@/hooks/useColors';
import { parseDecimalInput } from '@/lib/number-input';
import { MAX_DIARY_AMOUNT, normalizeNutritionLabel } from '@/lib/nutrition-label';
import { orderedMealNames } from '@/lib/ramadan-mode';
import { defaultConsumedAmount } from '@/lib/package-quantity';
import {
  buildProductSearchQueries,
  createRequestGate,
  fieldsFromAnalysis,
  nutritionMetaForSave,
  productPhotoAnalysisPayload,
  rankProductMatches,
  confidentProductMatch,
} from '@/lib/manual-food-analysis';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { compressImageForUpload } from '@/lib/image-compress';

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
  const { enabled: ramadanMode } = useRamadanMode();
  const mealOptions = orderedMealNames(ramadanMode) as MealName[];
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ barcode?: string; name?: string; brand?: string; packageSize?: string; mode?: string }>();
  const { isSignedIn } = useAuth();
  const { addFood, cacheProductResults } = useMacro();
  const analyzeMutation = useAnalyzeFoodNutrition();
  const confirmProductMutation = useConfirmVerifiedFoodProduct();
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
  const [productPhotoUri, setProductPhotoUri] = useState('');
  const [productPhotoBase64, setProductPhotoBase64] = useState('');
  const [analysis, setAnalysis] = useState<FoodNutritionAnalysis | null>(null);
  const [catalogMatches, setCatalogMatches] = useState<FoodProduct[]>([]);
  const [catalogSearching, setCatalogSearching] = useState(false);
  const [catalogMessage, setCatalogMessage] = useState('');
  const [expandedWebSources, setExpandedWebSources] = useState(false);
  const [expandedCatalogMatches, setExpandedCatalogMatches] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [selectedCatalogFood, setSelectedCatalogFood] = useState<FoodProduct | null>(null);
  const [catalogPackageReviewRequired, setCatalogPackageReviewRequired] = useState(false);
  const [editedAfterAnalysis, setEditedAfterAnalysis] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [accountRequired, setAccountRequired] = useState(false);
  // Web lookup of calories for a product photographed without a nutrition table.
  const webLookupMutation = useAnalyzeFoodNutrition();
  const [webLookup, setWebLookup] = useState<'idle' | 'searching' | 'found' | 'notFound' | 'error'>('idle');
  const [webLookupMessage, setWebLookupMessage] = useState('');
  const [refineText, setRefineText] = useState('');
  useUnsavedWork('manual-food', !!name.trim() || !!calories || !!productPhotoUri || !!analysis);
  const gateRef = useRef(createRequestGate());
  const savingRef = useRef(false);

  const clearCatalogSelection = () => {
    if (!selectedCatalogFood) return;
    setSelectedCatalogFood(null);
    setCatalogPackageReviewRequired(false);
    setAnalysis(null);
  };

  // Any manual change to numbers or basis means the AI confidence no longer describes the values.
  const markNumbersEdited = () => {
    gateRef.current.invalidate();
    setAnalyzing(false);
    setWebLookup('idle');
    clearCatalogSelection();
    if (analysis) setEditedAfterAnalysis(true);
  };

  const cancelPendingAnalysis = () => {
    gateRef.current.invalidate();
    setAnalyzing(false);
    setCatalogSearching(false);
    setWebLookup('idle');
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
    setCatalogPackageReviewRequired(false);
    setExpandedWebSources(false);
    setExpandedCatalogMatches(false);
    setWebLookup('idle');
    setWebLookupMessage('');
    setRefineText('');
  };

  const removePhoto = () => {
    cancelPendingAnalysis();
    setProductPhotoUri('');
    setProductPhotoBase64('');
    resetAfterPhotoChange();
  };

  const chooseBasis = (next: '100g' | '100ml') => {
    if (next === basis) return;
    setSaveError('');
    markNumbersEdited();
    setBasis(next);
  };

  const chooseCatalogFood = (food: FoodProduct, needsPackageReview = false) => {
    if (food.nutritionBasis === 'serving') return;
    cancelPendingAnalysis();
    setSaveError('');
    setCatalogMessage('');
    setEditedAfterAnalysis(false);
    setSelectedCatalogFood(food);
    setCatalogPackageReviewRequired(needsPackageReview);
    setAnalysis(null);
    setName(food.name);
    setBrand(food.brand);
    setCalories(String(food.calories));
    setProtein(String(food.protein));
    setCarbs(String(food.carbs));
    setFat(String(food.fat));
    setBasis(food.nutritionBasis ?? '100g');
    setReferenceAmount('100');
    setAmount(needsPackageReview ? '100' : defaultConsumedAmount(food.packageQuantity, food.nutritionBasis ?? '100g'));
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
              ? tx('اسمح باستخدام الكاميرا لتصوير المنتج أو الملصق.')
              : tx('اسمح باختيار صورة المنتج أو الملصق من مكتبة الصور.'),
          );
          return;
        }
      }

      const result = source === 'camera'
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
      const asset = result.assets?.[0];
      if (result.canceled || !asset) return;

      const firstWidth = 1800;
      let optimized = await compressImageForUpload(
        asset.uri,
        { maxWidth: firstWidth, sourceWidth: asset.width, compress: 0.72 },
      );
      if (!optimized.base64) throw new Error('Image processing did not return image data');
      if (optimized.base64.length > 4_000_000) {
        optimized = await compressImageForUpload(
          asset.uri,
          { maxWidth: 1400, sourceWidth: asset.width, compress: 0.58 },
        );
      }
      if (optimized.base64 && optimized.base64.length > 4_000_000) {
        optimized = await compressImageForUpload(
          asset.uri,
          { maxWidth: 1000, sourceWidth: asset.width, compress: 0.42 },
        );
      }
      if (!optimized.base64 || optimized.base64.length > 4_000_000) {
        Alert.alert(tx('الصورة كبيرة'), tx('اختر صورة أصغر أو صوّر اسم المنتج والملصق بوضوح.'));
        return;
      }

      cancelPendingAnalysis();
      setProductPhotoUri(optimized.uri);
      setProductPhotoBase64(optimized.base64);
      resetAfterPhotoChange();
    } catch {
      Alert.alert(tx('تعذر فتح الصورة'), tx('تحقق من أذونات الكاميرا والصور ثم حاول مرة أخرى.'));
    }
  };

  const searchCatalogByName = async (
    searchName: string,
    searchBrand: string,
    token: number,
    identity: { barcode?: string; packageSize?: string } = {},
  ): Promise<{ food: FoodProduct; needsPackageReview: boolean } | null> => {
    const queries = buildProductSearchQueries(searchName, searchBrand);
    if (queries.length === 0) {
      setCatalogMessage(tx('اكتب اسم المنتج أو العلامة للبحث في المكتبة.'));
      return null;
    }

    setCatalogSearching(true);
    setCatalogMessage('');
    setCatalogMatches([]);
    try {
      const searches = await Promise.allSettled([
        ...queries.flatMap((query) => [
          searchFoods(query, 1, 'saudi'),
          searchFoods(query, 1, 'global'),
        ]),
        ...(identity.barcode
          ? [searchFoods(identity.barcode, 1, 'saudi'), searchFoods(identity.barcode, 1, 'global')]
          : []),
      ]);
      if (!gateRef.current.isCurrent(token)) return null;
      const successfulSearches = searches.filter((result) => result.status === 'fulfilled');
      const foundProducts = searches.flatMap((result) =>
        result.status === 'fulfilled' ? result.value.foods : [],
      );
      const sourceProducts = foundProducts.filter(
        (food): food is FoodProduct => isCompleteFood(food) && food.nutritionBasis !== 'serving',
      );
      const rankedProducts = rankProductMatches(
        sourceProducts,
        searchName,
        searchBrand,
      );
      const exactBarcode = identity.barcode
        ? sourceProducts.filter((food) => food.barcode?.replace(/\D/g, '') === identity.barcode?.replace(/\D/g, ''))
        : [];
      const productKeys = new Set<string>();
      const completeProducts = [...exactBarcode, ...rankedProducts].filter((food) => {
        const key = food.barcode || food.id;
        if (productKeys.has(key)) return false;
        productKeys.add(key);
        return true;
      });
      setCatalogMatches(completeProducts.slice(0, 6));
      setExpandedCatalogMatches(false);
      cacheProductResults(completeProducts.slice(0, 6));
      const match = confidentProductMatch(completeProducts, {
        name: searchName,
        brand: searchBrand,
        barcode: identity.barcode,
        packageSize: identity.packageSize,
      });
      setCatalogMessage(successfulSearches.length === 0
        ? tx('تعذر الاتصال بمصادر المنتجات. تحقق من الإنترنت وحاول مرة أخرى.')
        : completeProducts.length > 0
          ? tx('وجدنا منتجات قريبة؛ طابق الاسم والعلامة والحجم قبل اختيارها.')
          : tx('لم نجد تطابقًا موثوقًا. أعد تصوير الاسم أو الملصق بوضوح.'));
      return match;
    } catch {
      if (!gateRef.current.isCurrent(token)) return null;
      setCatalogMessage(tx('تعذر الاتصال بمصادر المنتجات. تحقق من الإنترنت وحاول مرة أخرى.'));
      return null;
    } finally {
      if (gateRef.current.isCurrent(token)) setCatalogSearching(false);
    }
  };

  const analyzeNutrition = async () => {
    if (isSignedIn !== true) {
      setAccountRequired(true);
      return;
    }
    setAccountRequired(false);
    if (!productPhotoBase64) {
      Alert.alert(tx('أضف صورة للمنتج'), tx('صوّر الواجهة أو ملصق التغذية؛ سنحدد نوع الصورة تلقائيًا.'));
      return;
    }
    const token = gateRef.current.next();
    setAnalyzing(true);
    setWebLookup('idle');
    setWebLookupMessage('');
    setCatalogSearching(false);
    try {
      setCatalogMatches([]);
      setCatalogMessage('');
      setSelectedCatalogFood(null);
      setCatalogPackageReviewRequired(false);
      setExpandedWebSources(false);
      setExpandedCatalogMatches(false);
      const result = await analyzeMutation.mutateAsync({
        data: {
          sessionConsent: true,
          productName: name.trim(),
          brand: brand.trim(),
          barcode: typeof params.barcode === 'string' ? params.barcode : undefined,
          packageSize: typeof params.packageSize === 'string' ? params.packageSize : undefined,
          ...productPhotoAnalysisPayload(productPhotoBase64),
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

      if (
        productPhotoBase64
        && next.name.trim()
        && (result.status !== 'ready' || result.sourceType === 'unknown')
      ) {
        const [catalogMatch, foundOnWeb] = await Promise.all([
          searchCatalogByName(next.name, next.brand, token, {
            barcode: typeof params.barcode === 'string' ? params.barcode : undefined,
            packageSize: result.packageSize || (typeof params.packageSize === 'string' ? params.packageSize : undefined),
          }),
          lookupProductOnWeb(next.name, next.brand, token),
        ]);
        if (!foundOnWeb && catalogMatch && gateRef.current.isCurrent(token)) {
          chooseCatalogFood(catalogMatch.food, catalogMatch.needsPackageReview);
          setCatalogMessage(catalogMatch.needsPackageReview
            ? ''
            : tx('عبّينا القيم من مكتبة المنتجات؛ راجعها قبل الحفظ.'));
        }
      }
    } catch (error) {
      if (!gateRef.current.isCurrent(token)) return;
      setAnalyzing(false);
      setCatalogSearching(false);
      Alert.alert(tx('تعذر التحليل'), readAiError(error));
    }
  };

  const lookupProductOnWeb = async (searchName: string, searchBrand: string, token: number): Promise<boolean> => {
    setWebLookup('searching');
    setWebLookupMessage('');
    try {
      const result = await webLookupMutation.mutateAsync({
        data: {
          sessionConsent: true,
          productName: searchName.slice(0, 120),
          brand: searchBrand.slice(0, 120),
          barcode: typeof params.barcode === 'string' ? params.barcode : undefined,
          packageSize: typeof params.packageSize === 'string' ? params.packageSize : undefined,
          details: '',
          identificationOnly: true,
        },
      });
      if (!gateRef.current.isCurrent(token)) return false;
      if (result.status === 'ready' && (result.sourceType === 'web' || result.sourceType === 'label')) {
        const values = fieldsFromAnalysis(result, { name: searchName, brand: searchBrand, calories: '', protein: '', carbs: '', fat: '', basis: '100g' });
        setAnalysis(result);
        setEditedAfterAnalysis(false);
        setBasis(values.basis);
        setReferenceAmount('100');
        setCalories(values.calories);
        setProtein(values.protein);
        setCarbs(values.carbs);
        setFat(values.fat);
        setWebLookup('found');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        return true;
      }
      // Not verified: say so plainly and keep the sources so the user can check them.
      setAnalysis((previous) => previous
        ? { ...previous, notes: result.notes, webSources: result.webSources, missingDetails: result.missingDetails }
        : result);
      setWebLookup('notFound');
      return false;
    } catch (error) {
      if (!gateRef.current.isCurrent(token)) return false;
      setWebLookupMessage(readAiError(error));
      setWebLookup('error');
      return false;
    }
  };

  const retryWebLookup = async () => {
    const base = name.trim();
    if (!base) {
      Alert.alert(tx('اسم المنتج مطلوب'), tx('اكتب اسم المنتج أولًا.'));
      return;
    }
    const token = gateRef.current.next();
    setCatalogSearching(false);
    await lookupProductOnWeb(`${base} ${refineText.trim()}`.trim(), brand.trim(), token);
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
    const confirmedAnalysis = analysis;
    const barcode = typeof params.barcode === 'string' ? params.barcode : undefined;
    const sameIdentity = confirmedAnalysis
      && name.trim() === confirmedAnalysis.productName.trim()
      && brand.trim() === confirmedAnalysis.brand.trim();
    if (
      !selectedCatalogFood
      && !editedAfterAnalysis
      && sameIdentity
      && confirmedAnalysis?.confirmationToken
      && (confirmedAnalysis.sourceType === 'label' || confirmedAnalysis.sourceType === 'web')
    ) {
      void confirmProductMutation.mutateAsync({
        data: {
          productName: confirmedAnalysis.productName,
          brand: confirmedAnalysis.brand,
          barcode,
          packageSize: confirmedAnalysis.packageSize || (typeof params.packageSize === 'string' ? params.packageSize : undefined),
          basis: confirmedAnalysis.basis,
          calories: per100.calories,
          protein: per100.protein,
          carbs: per100.carbs,
          fat: per100.fat,
          fiber: typeof confirmedAnalysis.fiber === 'number' ? confirmedAnalysis.fiber : undefined,
          sugar: typeof confirmedAnalysis.sugar === 'number' ? confirmedAnalysis.sugar : undefined,
          sodium: typeof confirmedAnalysis.sodium === 'number' ? confirmedAnalysis.sodium : undefined,
          potassium: typeof confirmedAnalysis.potassium === 'number' ? confirmedAnalysis.potassium : undefined,
          sourceType: confirmedAnalysis.sourceType,
          sourceId: confirmedAnalysis.sourceId,
          sourceUrl: confirmedAnalysis.sourceUrl,
          confirmationToken: confirmedAnalysis.confirmationToken,
        },
      }).catch(() => undefined);
    }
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
  const visibleWebSources = (analysis?.webSources ?? []).slice(0, expandedWebSources ? undefined : 2);
  const visibleCatalogMatches = catalogMatches.slice(0, expandedCatalogMatches ? undefined : 2);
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
          title={params.name ? tx('أكمل بيانات المنتج') : params.mode === 'label' ? tx('صوّر ملصق العبوة') : tx('أضف بيانات المنتج')}
          subtitle={params.name
            ? tx('بيانات الماكروز ناقصة؛ انقلها من الملصق لأي كمية مكتوبة عليه.')
            : params.mode === 'label' ? tx('صوّر جدول القيم الغذائية ونملأ الأرقام للمراجعة.') : tx('صوّر المنتج أو الملصق؛ سنبحث عن الماكروز ونملأها للمراجعة.')}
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
              <Text style={logicalStyle([styles.aiTitle, { color: colors.foreground }])}>{params.mode === 'label' ? tx('صوّر ملصق العبوة') : tx('صوّر المنتج أو الملصق')}</Text>
              <Text style={logicalStyle([styles.aiHint, { color: colors.mutedForeground }])}>
                {params.mode === 'label' ? tx('خلّ جدول القيم كامل وواضح في الصورة.') : tx('صورة واحدة تكفي. نقرأ القيم إذا ظهر الملصق، أو نتعرّف على المنتج ونبحث عنه تلقائيًا.')}</Text>
            </View>
          </View>
          {productPhotoUri ? (
            <View style={logicalStyle(styles.selectedProductPhoto)}>
              <View style={logicalStyle(styles.photoPreviewWrap)}>
                <Image source={{ uri: productPhotoUri }} style={logicalStyle(styles.productPhotoPreview)} contentFit="cover" />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tx('إزالة الصورة')}
                  onPress={removePhoto}
                  style={logicalStyle([styles.removePhoto, { backgroundColor: colors.card }])}
                  testID="food-photo-remove"
                >
                  <Feather name="x" size={17} color={colors.destructive} />
                </Pressable>
              </View>
              <Text style={logicalStyle([styles.photoSlotLabel, { color: colors.mutedForeground }])}>
                {tx('سنحدّد تلقائيًا إن كانت الصورة للواجهة أو للملصق')}
              </Text>
            </View>
          ) : (
            <View style={logicalStyle([styles.photoPlaceholderWide, { backgroundColor: colors.muted, borderColor: colors.border }])}>
              <Feather name="camera" size={25} color={colors.primary} />
              <Text style={logicalStyle([styles.photoPlaceholderText, { color: colors.mutedForeground }])}>
                {tx('واجهة المنتج أو جدول التغذية')}
              </Text>
            </View>
          )}
          <View style={logicalStyle(styles.photoActions)}>
            <Pressable
              accessibilityRole="button"
              onPress={() => void choosePhoto('camera')}
              style={logicalStyle([styles.photoButton, { backgroundColor: colors.muted }])}
              testID="food-photo-camera"
            >
              <Feather name="camera" size={16} color={colors.primary} />
              <Text style={logicalStyle([styles.photoButtonText, { color: colors.foreground }])}>
                {tx('صوّر الآن')}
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
                {tx('اختر من الصور')}
              </Text>
            </Pressable>
          </View>
          <ActionButton
            title={tx('حلّل الصورة وأظهر القيم')}
            onPress={() => void analyzeNutrition()}
            loading={isAnalyzing}
            disabled={isAnalyzing || !productPhotoBase64}
            icon={<Feather name="zap" size={17} color={colors.primaryForeground} />}
            testID="analyze-food-nutrition"
          />
          {accountRequired ? (
            <View style={logicalStyle([styles.accountRequired, { backgroundColor: colors.secondary }])}>
              <Text style={logicalStyle([styles.accountRequiredText, { color: colors.foreground }])}>
                {tx('أنشئ حسابًا مجانيًا لحفظ سجلّك ومزامنته واستخدام ميزات الذكاء الاصطناعي.')}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/sign-up')}
                testID="food-ai-create-account"
              >
                <Text style={logicalStyle([styles.accountRequiredLink, { color: colors.primary }])}>
                  {tx('إنشاء حساب مجاني')}
                </Text>
              </Pressable>
            </View>
          ) : null}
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
                  <Text style={logicalStyle([styles.catalogHeading, { color: colors.foreground }])}>
                    {tx('مصادر للتحقق ({0})', analysis.webSources.length)}
                  </Text>
                  {visibleWebSources.map((source) => (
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
                        <Text numberOfLines={2} style={logicalStyle([styles.webSourceTitle, { color: colors.primary }])}>{source.title}</Text>
                      </View>
                      <Text numberOfLines={2} style={logicalStyle([styles.webSourceSnippet, { color: colors.mutedForeground }])}>{source.snippet}</Text>
                    </Pressable>
                  ))}
                  {analysis.webSources.length > 2 ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ expanded: expandedWebSources }}
                      onPress={() => setExpandedWebSources((value) => !value)}
                      style={logicalStyle(styles.expandSources)}
                      testID="toggle-web-sources"
                    >
                      <Text style={logicalStyle([styles.expandSourcesText, { color: colors.primary }])}>
                        {expandedWebSources
                          ? tx('إخفاء المراجع')
                          : tx('عرض كل المراجع ({0})', analysis.webSources.length)}
                      </Text>
                      <Feather name={expandedWebSources ? 'chevron-up' : 'chevron-down'} size={15} color={colors.primary} />
                    </Pressable>
                  ) : null}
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
                {tx('نبحث عن تطابق واضح في مصادر المنتجات…')}</Text>
            </View>
          ) : null}
          {webLookup === 'searching' ? (
            <View style={logicalStyle(styles.catalogStatus)} testID="web-lookup-searching">
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={logicalStyle([styles.analysisNote, { color: colors.mutedForeground }])}>
                {tx('نبحث عن سعراته في الإنترنت…')}</Text>
            </View>
          ) : null}
          {webLookup === 'found' ? (
            <Text style={logicalStyle([styles.analysisNote, { color: colors.foreground }])} testID="web-lookup-found">
              {tx('وجدنا سعراته في الإنترنت؛ راجع المطابقة والمصدر قبل الحفظ.')}</Text>
          ) : null}
          {(webLookup === 'notFound' || webLookup === 'error') && !catalogSearching && catalogMatches.length === 0 ? (
            <View style={logicalStyle([styles.analysisResult, { backgroundColor: colors.muted }])} testID="web-lookup-not-found">
              <Text style={logicalStyle([styles.analysisNote, { color: colors.foreground }])}>
                {webLookup === 'error'
                  ? (webLookupMessage || tx('تعذر البحث في الإنترنت الآن. جرّب مرة ثانية.'))
                  : tx('ما حصلنا سعرات موثوقة لهذا المنتج على الإنترنت.')}
              </Text>
              <Text style={logicalStyle([styles.analysisNote, { color: colors.mutedForeground }])}>
                {tx('لن نخمّن الأرقام. اكتب النكهة أو الحجم لنبحث بدقة أكثر، أو استخدم طريقة ثانية:')}</Text>
              <Field
                label={tx('النكهة أو الحجم (اختياري)')}
                value={refineText}
                onChangeText={setRefineText}
                placeholder={tx('مثال: فانيلا 500 مل')}
                testID="web-lookup-refine"
              />
              <ActionButton
                title={tx('ابحث مرة ثانية')}
                onPress={() => void retryWebLookup()}
                disabled={!name.trim()}
                icon={<Feather name="search" size={17} color={colors.primaryForeground} />}
                testID="web-lookup-retry"
              />
              <ActionButton
                title={tx('امسح الباركود')}
                onPress={() => router.push('/scan')}
                secondary
                icon={<Feather name="maximize" size={17} color={colors.primary} />}
                testID="web-lookup-scan"
              />
              <ActionButton
                title={tx('صوّر ملصق التغذية')}
                onPress={() => void choosePhoto('camera')}
                secondary
                icon={<Feather name="camera" size={17} color={colors.primary} />}
                testID="web-lookup-label-photo"
              />
            </View>
          ) : null}
          {catalogMessage ? (
            <Text style={logicalStyle([styles.analysisNote, { color: colors.mutedForeground }])}>{catalogMessage}</Text>
          ) : null}
          {catalogMatches.length > 0 ? (
            <View style={logicalStyle(styles.catalogMatches)}>
              <Text style={logicalStyle([styles.catalogHeading, { color: colors.foreground }])}>{tx('نتائج قريبة · طابق الاسم قبل الاختيار')}</Text>
              {hasDifferentPackageSizes ? (
                <Text style={logicalStyle([styles.analysisNote, { color: colors.primary }])}>
                  {tx('وجدنا أحجام عبوات مختلفة. اختر الحجم المطابق لمنتجك؛ ستُجهّز كمية العبوة تلقائيًا إذا كان وزنها واضحًا.')}</Text>
              ) : null}
              {visibleCatalogMatches.map((food, index) => {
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
              {catalogMatches.length > 2 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: expandedCatalogMatches }}
                  onPress={() => setExpandedCatalogMatches((value) => !value)}
                  style={logicalStyle(styles.expandSources)}
                  testID="toggle-catalog-matches"
                >
                  <Text style={logicalStyle([styles.expandSourcesText, { color: colors.primary }])}>
                    {expandedCatalogMatches
                      ? tx('إخفاء النتائج')
                      : tx('عرض كل النتائج ({0})', catalogMatches.length)}
                  </Text>
                  <Feather name={expandedCatalogMatches ? 'chevron-up' : 'chevron-down'} size={15} color={colors.primary} />
                </Pressable>
              ) : null}
            </View>
          ) : null}
          {selectedCatalogFood ? (
            <Text style={logicalStyle([styles.analysisNote, { color: colors.primary }])}>
              {catalogPackageReviewRequired
                ? tx('تأكد من حجم العبوة')
                : selectedCatalogFood.packageQuantity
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
                {mealOptions.map((option) => (
              <Pressable key={option} onPress={() => { setSaveError(''); setMeal(option); }} testID={`manual-meal-${option}`}>
                <SmallTag label={mealLabel(option)} active={meal === option} />
              </Pressable>
            ))}
          </View>
          {saveError ? <Text accessibilityLiveRegion="polite" style={logicalStyle([styles.saveError, { color: colors.destructive }])} testID="manual-save-error">{saveError}</Text> : null}
          <ActionButton title={isAnalyzing ? tx('انتظر انتهاء التحليل') : tx('احفظ وأضف إلى يومي')} onPress={save} disabled={isAnalyzing} icon={<Feather name="check" size={17} color={colors.primaryForeground} />} testID="save-manual-food" />
        </Card>
          <Text style={logicalStyle([styles.hint, { color: colors.mutedForeground }])}>{tx('راجع الملصق وتأكد من الكمية والوحدة؛ القيم تقديرية.')}</Text>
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
  selectedProductPhoto: { alignItems: 'center', gap: 5 },
  photoActions: { flexDirection: 'row-reverse', gap: 9 },
  photoButton: { flex: 1, minHeight: 42, borderRadius: 13, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 10 },
  photoButtonText: { fontSize: 11, fontWeight: '700' },
  photoPreviewWrap: { position: 'relative' },
  productPhotoPreview: { width: 126, height: 126, borderRadius: 12 },
  photoPlaceholderWide: { minHeight: 90, borderWidth: 1, borderStyle: 'dashed', borderRadius: 14, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12 },
  photoPlaceholderText: { fontSize: 10, fontWeight: '700' },
  photoSlotLabel: { fontSize: 11, fontWeight: '800', textAlign: 'center' },
  removePhoto: { position: 'absolute', top: 5, left: 5, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  analysisResult: { gap: 8, borderRadius: 14, padding: 12 },
  accountRequired: { gap: 8, borderRadius: 14, padding: 12 },
  accountRequiredText: { fontSize: 12, lineHeight: 18, textAlign: 'right' },
  accountRequiredLink: { fontSize: 13, fontWeight: '800', textAlign: 'right' },
  analysisStatusRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  analysisBasis: { fontSize: 10, fontWeight: '700' },
  analysisNote: { fontSize: 11, textAlign: 'right', writingDirection: 'rtl', lineHeight: 17 },
  webSources: { gap: 8 },
  webSource: { borderRadius: 10, padding: 8, gap: 4 },
  webSourceTitleRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6 },
  webSourceTitle: { flex: 1, fontSize: 11, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  webSourceSnippet: { fontSize: 10, textAlign: 'right', writingDirection: 'rtl', lineHeight: 14 },
  expandSources: { minHeight: 34, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 5 },
  expandSourcesText: { fontSize: 10, fontWeight: '800' },
  catalogStatus: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  catalogMatches: { gap: 8 },
  catalogHeading: { fontSize: 12, fontWeight: '800', textAlign: 'right' },
  catalogMatch: { borderWidth: 1, borderRadius: 11, padding: 8, gap: 4 },
  catalogMatchTop: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  catalogMatchName: { flex: 1, alignItems: 'flex-end', gap: 3 },
  catalogProductName: { fontSize: 11, fontWeight: '800', textAlign: 'right' },
  catalogMacros: { fontSize: 9, lineHeight: 13, textAlign: 'right', writingDirection: 'rtl' },
  catalogConfidence: { flexDirection: 'row-reverse', alignItems: 'center', alignSelf: 'flex-end', gap: 5, borderRadius: 999, paddingHorizontal: 7, paddingVertical: 3 },
  catalogConfidenceText: { fontSize: 9, fontWeight: '800' },
  form: { gap: 14 },
  nutrients: { gap: 12 },
  basisRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  basisLabel: { fontSize: 13, fontWeight: '700', textAlign: 'right' },
  basisOptions: { flexDirection: 'row-reverse', gap: 8 },
  mealPicker: { flexDirection: 'row-reverse', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  hint: { fontSize: 11, lineHeight: 17, textAlign: 'right', writingDirection: 'rtl' },
  saveError: { fontSize: 12, lineHeight: 18, fontWeight: '700', textAlign: 'right', writingDirection: 'rtl' },
});
