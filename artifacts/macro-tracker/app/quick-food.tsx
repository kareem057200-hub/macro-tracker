'use no memo';
import { tx, useUiLanguage, mealLabel , logicalStyle} from '@/lib/i18n';
import { useUnsavedWork } from '@/lib/app-updates';
import { Feather } from '@/components/SafeFeather';
import { MotivationBanner } from '@/components/MotivationBanner';
import { useAuth } from '@clerk/expo';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import {
  useAnalyzeFoodNutrition,
  useTranscribeFood,
  type FoodNutritionAnalysis,
} from '@workspace/api-client-react';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Platform, Pressable, StyleSheet, View } from 'react-native';
import { AppText as Text } from '@/components/AppTypography';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { ActionButton, Card, Field, Heading, SmallTag } from '@/components/MacroUI';
import { useMacro, type MealName } from '@/context/MacroContext';
import { useRamadanMode } from '@/context/RamadanModeContext';
import { useColors } from '@/hooks/useColors';
import { useFoodVoiceRecorder, MAX_FOOD_RECORDING_MS, type VoiceResult } from '@/hooks/useFoodVoiceRecorder';
import { defaultFoodAmount, foodAmountUnit, searchLocalSaudiDishes, searchRestaurantFoods, type FoodProduct } from '@/lib/foods';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { parseDecimalInput } from '@/lib/number-input';
import { createRequestGate } from '@/lib/manual-food-analysis';
import { stableQuickFoodId } from '@/lib/quick-food-id';
import { compressImageForUpload } from '@/lib/image-compress';
import { describeQuickError, portionAmountFrom, scalePer100, type QuickProblem } from '@/lib/quick-meal-estimate';
import { MAX_DIARY_AMOUNT, normalizeNutritionLabel } from '@/lib/nutrition-label';
import { orderedMealNames } from '@/lib/ramadan-mode';
import { buildQuickMealDetails, type QuickMealContext } from '@/lib/quick-meal-context';

type Mode = 'text' | 'photo' | 'voice';
type EntryMethod = Mode | 'barcode' | 'product' | 'library';
type Analysis = FoodNutritionAnalysis & { portionGrams?: number; portionDescription?: string };

const MODES: { key: Mode; label: string; icon: 'edit-3' | 'camera' | 'mic' }[] = [
  { key: 'text', get label() { return tx('كتابة'); }, icon: 'edit-3' },
  { key: 'photo', get label() { return tx('صورة'); }, icon: 'camera' },
  { key: 'voice', get label() { return tx('صوت'); }, icon: 'mic' },
];

/** Deletes only our own manipulator output in the app cache, never the user's original. */
function discardOwnImage(uri: string | null | undefined) {
  if (!uri || Platform.OS === 'web') return;
  void FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => undefined);
}

function displayMacro(value: number, digits = 1): string {
  return value.toFixed(digits).replace(/\.0$/, '');
}

export default function QuickFoodScreen() {
  useUiLanguage();
  const colors = useColors();
  const { enabled: ramadanMode } = useRamadanMode();
  const mealOptions = useMemo(() => orderedMealNames(ramadanMode) as MealName[], [ramadanMode]);
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ meal?: string; mode?: string }>();
  const { addFood, addFoods, selectedDiaryDate, setSelectedDiaryDate } = useMacro();
  const { userId, isSignedIn } = useAuth();
  const analyzeMutation = useAnalyzeFoodNutrition();
  const transcribeMutation = useTranscribeFood();
  const analyzeRef = useRef(analyzeMutation.mutateAsync);
  analyzeRef.current = analyzeMutation.mutateAsync;
  const transcribeRef = useRef(transcribeMutation.mutateAsync);
  transcribeRef.current = transcribeMutation.mutateAsync;

  // Diary day captured at open, so a later date change elsewhere cannot redirect this save.
  const diaryDateRef = useRef(selectedDiaryDate);
  const initialMeal = mealOptions.find((m) => m === params.meal) ?? 'وجبة خفيفة';

  const initialMode = params.mode === 'text' || params.mode === 'photo' || params.mode === 'voice'
    ? params.mode
    : null;
  const [mode, setMode] = useState<Mode | null>(initialMode);
  const [description, setDescription] = useState('');
  const [photoNote, setPhotoNote] = useState('');
  const [debouncedPhotoNote, setDebouncedPhotoNote] = useState('');
  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedPhotoNote(photoNote), 180);
    return () => clearTimeout(timeout);
  }, [photoNote]);
  const photoCatalogMatches = useMemo(() => {
    const query = debouncedPhotoNote.trim();
    if (query.length < 2) return [];
    const unique = new Map<string, FoodProduct>();
    for (const item of [...searchLocalSaudiDishes(query), ...searchRestaurantFoods(query)]) {
      if (item.nutritionComplete !== false && !unique.has(item.id)) unique.set(item.id, item);
    }
    return [...unique.values()].slice(0, 5);
  }, [debouncedPhotoNote]);
  const [photoContext, setPhotoContext] = useState<QuickMealContext>({});
  const [photoUri, setPhotoUri] = useState('');
  const [photoBase64, setPhotoBase64] = useState('');
  const [transcript, setTranscript] = useState('');
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [multiMealAmounts, setMultiMealAmounts] = useState<Record<string, string>>({});
  const [selectedMultiMealIds, setSelectedMultiMealIds] = useState<string[]>([]);
  const [savedMessage, setSavedMessage] = useState('');
  const [savedMeal, setSavedMeal] = useState<{ date: string; meal: string } | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [basis, setBasis] = useState<'100g' | '100ml'>('100g');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [labelAmount, setLabelAmount] = useState('100');
  const pendingAudio = useRef<VoiceResult>(null);
  const [hasLocalAudio, setHasLocalAudio] = useState(false);
  const [meal, setMeal] = useState<MealName>(initialMeal);
  const [busy, setBusy] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [edited, setEdited] = useState(false);
  const [amountEdited, setAmountEdited] = useState(false);
  const [problem, setProblem] = useState<QuickProblem | null>(null);
  const [pickingPhoto, setPickingPhoto] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const gate = useRef(createRequestGate());
  const busyRef = useRef(false);
  const savingRef = useRef(false);
  const pickingRef = useRef(false);
  const mountedRef = useRef(true);
  // Session token: bumped on owner change, mode switch, unmount, or discarded voice capture.
  const sessionRef = useRef(0);
  const recordSessionRef = useRef(-1);
  const photoUriRef = useRef('');
  const setOwnPhoto = useCallback((uri: string, base64: string) => {
    if (photoUriRef.current && photoUriRef.current !== uri) discardOwnImage(photoUriRef.current);
    photoUriRef.current = uri;
    setPhotoUri(uri);
    setPhotoBase64(base64);
  }, []);

  const handleVoiceResultRef = useRef<(r: VoiceResult) => void>(() => undefined);
  const voice = useFoodVoiceRecorder((r) => handleVoiceResultRef.current(r));
  useUnsavedWork('quick-food', !savedMessage && (!!voice.recording || !!photoUri || !!description.trim() || !!transcript.trim() || !!analysis));

  const resetAnalysis = useCallback(() => {
    gate.current.invalidate();
    busyRef.current = false;
    setBusy(false);
    setTranscribing(false);
    setEdited(false);
    setAmountEdited(false);
    setAnalysis(null);
    setMultiMealAmounts({});
    setSelectedMultiMealIds([]);
    setEditMode(false);
    setName('');
    setAmount('');
    setCalories('');
    setProtein('');
    setCarbs('');
    setFat('');
    setLabelAmount('100');
    setProblem(null);
  }, []);

  const stopVoiceRef = useRef(voice.stop);
  stopVoiceRef.current = voice.stop;

  /** Drops all sensitive session material: media, transcript, and results. */
  const resetSensitive = useCallback(() => {
    sessionRef.current += 1;
    resetAnalysis();
    void stopVoiceRef.current(false);
    pendingAudio.current = null;
    setHasLocalAudio(false);
    setOwnPhoto('', '');
    setTranscript('');
    setPhotoContext({});
  }, [resetAnalysis, setOwnPhoto]);

  useEffect(() => {
    mountedRef.current = true;
    const g = gate.current;
    return () => {
      mountedRef.current = false;
      sessionRef.current += 1;
      g.invalidate();
      pendingAudio.current = null;
      discardOwnImage(photoUriRef.current);
      photoUriRef.current = '';
    };
  }, []);

  // Account change: nothing from the previous owner may survive.
  const ownerRef = useRef(userId ?? null);
  useEffect(() => {
    if (ownerRef.current === (userId ?? null)) return;
    ownerRef.current = userId ?? null;
    resetSensitive();
    setDescription('');
    setPhotoNote('');
  }, [userId, resetSensitive]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      // The camera/gallery sheet itself backgrounds the app on Android; do not cancel that intentional operation.
      if (pickingRef.current || voice.isRequestingPermission()) return;
      const backgrounded = state === 'background' || (Platform.OS !== 'web' && state === 'inactive');
      if (!backgrounded || (!voice.isRecording() && !pendingAudio.current)) return;

      // Preserve the reviewable meal/photo draft when the user switches apps.
      // Discard only an in-flight local voice capture, which must not resume/upload silently.
      sessionRef.current += 1;
      recordSessionRef.current = -1;
      gate.current.invalidate();
      busyRef.current = false;
      setBusy(false);
      setTranscribing(false);
      void stopVoiceRef.current(false);
      pendingAudio.current = null;
      setHasLocalAudio(false);
    });
    return () => sub.remove();
  }, [voice]);

  useEffect(() => {
    if (!voice.recording) { setElapsed(0); return undefined; }
    const t = setInterval(() => setElapsed(Date.now() - voice.startedAt), 500);
    return () => clearInterval(t);
  }, [voice.recording, voice.startedAt]);

  useEffect(() => {
    if (params.mode === 'voice') setMode('voice');
  }, [params.mode]);

  const analysisInput = (): { details: string; image?: string } | null => {
    if (mode === 'text') return description.trim() ? { details: description.trim() } : null;
    if (mode === 'voice') return transcript.trim() ? { details: transcript.trim() } : null;
    if (mode === 'photo') return photoBase64 ? { details: buildQuickMealDetails(photoNote, photoContext), image: photoBase64 } : null;
    return null;
  };

  const togglePhotoContext = (key: keyof QuickMealContext, value: string) => {
    setPhotoContext((current) => {
      const next = { ...current };
      if (key === 'preparation') {
        const selected = value as NonNullable<QuickMealContext['preparation']>;
        next.preparation = next.preparation === selected ? undefined : selected;
      } else if (key === 'additions') {
        const selected = value as NonNullable<QuickMealContext['additions']>;
        next.additions = next.additions === selected ? undefined : selected;
      } else {
        const selected = value as NonNullable<QuickMealContext['portion']>;
        next.portion = next.portion === selected ? undefined : selected;
      }
      return next;
    });
    resetAnalysis();
  };

  const runAnalysis = async () => {
    if (busyRef.current || voice.isRecording()) return;
    if (isSignedIn !== true) {
      setProblem({
        message: tx('أنشئ حسابًا مجانيًا لحفظ سجلّك ومزامنته واستخدام ميزات الذكاء الاصطناعي.'),
        action: 'signin',
      });
      return;
    }
    const input = analysisInput();
    if (!input) {
      setProblem({ message: mode === 'photo' ? tx('أضف صورة للوجبة أولًا.') : mode === 'voice' ? tx('سجّل وصفك أولًا وراجع النص.') : tx('اكتب ما أكلت، مثال: صحن كبسة دجاج مع سلطة.') });
      return;
    }
    const requestId = gate.current.next();
    busyRef.current = true;
    setBusy(true);
    setProblem(null);
    setAnalysis(null);
    setEdited(false);
    setAmountEdited(false);
    try {
      const result = (await analyzeRef.current({
        data: {
          sessionConsent: true,
          mealEstimate: true,
          details: input.details,
          imageBase64: input.image,
          imageMimeType: input.image ? 'image/jpeg' : undefined,
        },
      })) as Analysis;
      if (!mountedRef.current || !gate.current.isCurrent(requestId)) return;
      const usable = result.status !== 'unreadable';
      const num = (v: number | null) => (usable && v !== null && Number.isFinite(v) && v >= 0 ? String(v) : '');
      setAnalysis(result);
      const reviewItems = (result.meals?.length ?? 0) > 1
        ? result.meals ?? []
        : result.components?.length ? result.components : result.meals ?? [];
      setMultiMealAmounts(Object.fromEntries(
        reviewItems.map((detectedMeal) => [detectedMeal.id, portionAmountFrom(detectedMeal)]),
      ));
      setSelectedMultiMealIds(reviewItems.filter((item) => item.status === 'ready').map((item) => item.id));
      setBasis(result.basis);
      setName(result.productName?.trim() || input.details.slice(0, 120) || tx('وجبة من صورة'));
      setCalories(num(result.calories));
      setProtein(num(result.protein));
      setCarbs(num(result.carbs));
      setFat(num(result.fat));
      setLabelAmount('100');
      setAmount(portionAmountFrom(result));
      setEditMode(result.status !== 'ready' && !result.meals?.length);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    } catch (error) {
      if (mountedRef.current && gate.current.isCurrent(requestId)) {
        setProblem(describeQuickError(error, tx('تعذر تحليل الوجبة الآن. حاول مرة أخرى.'), 'image'));
      }
    } finally {
      if (mountedRef.current && gate.current.isCurrent(requestId)) {
        busyRef.current = false;
        setBusy(false);
      }
    }
  };

  const transcribe = async (result: VoiceResult, token: number, owner: string | null) => {
    // Validate the live session and owner before any network request.
    if (!mountedRef.current || token !== sessionRef.current || token !== recordSessionRef.current) return;
    if (owner !== ownerRef.current) return;
    if (!result) return;
    if ('error' in result) { setProblem({ message: result.error }); return; }
    pendingAudio.current = result;
    setHasLocalAudio(true);
    if (isSignedIn !== true) {
      setProblem({
        message: tx('أنشئ حسابًا مجانيًا لحفظ سجلّك ومزامنته واستخدام ميزات الذكاء الاصطناعي.'),
        action: 'signin',
      });
      return;
    }
    if (busyRef.current) return;
    const requestId = gate.current.next();
    busyRef.current = true;
    setTranscribing(true);
    try {
      const res = await transcribeRef.current({ data: { sessionConsent: true, audioBase64: result.audioBase64 } });
      if (!mountedRef.current || !gate.current.isCurrent(requestId) || token !== sessionRef.current) return;
      const text = res.text.trim();
      if (!text) setProblem({ message: tx('لم نلتقط كلامًا واضحًا. سجّل مرة أخرى بصوت أوضح.') });
      setTranscript(text.slice(0, 1200));
      pendingAudio.current = null;
      setHasLocalAudio(false);
      recordSessionRef.current = -1;
    } catch (error) {
      if (mountedRef.current && gate.current.isCurrent(requestId)) {
        setProblem(describeQuickError(error, tx('تعذر تحويل التسجيل إلى نص. حاول مرة أخرى.'), 'audio'));
      }
    } finally {
      if (mountedRef.current && gate.current.isCurrent(requestId)) {
        busyRef.current = false;
        setTranscribing(false);
      }
    }
  };
  handleVoiceResultRef.current = (r) => { void transcribe(r, recordSessionRef.current, ownerRef.current); };

  const toggleRecording = async () => {
    if (busyRef.current) return;
    if (voice.isRecording()) {
      const token = recordSessionRef.current;
      const owner = ownerRef.current;
      const result = await voice.stop(true);
      await transcribe(result, token, owner);
      return;
    }
    resetAnalysis();
    setTranscript('');
    pendingAudio.current = null;
    setHasLocalAudio(false);
    const token = sessionRef.current;
    recordSessionRef.current = token;
    const err = await voice.start();
    if (token !== sessionRef.current) { void voice.stop(false); return; }
    if (err && mountedRef.current) setProblem({ message: err });
  };

  const choosePhoto = async (source: 'camera' | 'library') => {
    if (pickingRef.current || busyRef.current) return;
    pickingRef.current = true;
    setPickingPhoto(true);
    setProblem(null);
    const token = sessionRef.current;
    const owner = ownerRef.current;
    const live = () => mountedRef.current && token === sessionRef.current && owner === ownerRef.current;
    const made: string[] = [];
    try {
      if (Platform.OS !== 'web') {
        const permission = source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!live()) return;
        if (!permission.granted) {
          setProblem({ message: source === 'camera' ? tx('اسمح باستخدام الكاميرا من إعدادات الجهاز لتصوير الوجبة.') : tx('اسمح بالوصول إلى الصور من إعدادات الجهاز.') });
          return;
        }
      }
      const result = source === 'camera'
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
      if (!live()) return;
      const asset = result.assets?.[0];
      if (result.canceled || !asset) return;
      let optimized = await compressImageForUpload(
        asset.uri,
        { maxWidth: 1400, sourceWidth: asset.width, compress: 0.62 },
      );
      made.push(optimized.uri);
      if (!live()) return;
      if (!optimized.base64 || optimized.base64.length > 4_000_000) {
        optimized = await compressImageForUpload(
          asset.uri,
          { maxWidth: 900, sourceWidth: asset.width, compress: 0.45 },
        );
        made.push(optimized.uri);
      }
      if (!live()) return;
      if (!optimized.base64 || optimized.base64.length > 4_000_000) {
        setProblem({ message: tx('الصورة كبيرة جدًا. صوّر الطبق عن قرب أو اختر صورة أصغر.') });
        return;
      }
      resetAnalysis();
      setOwnPhoto(optimized.uri, optimized.base64);
    } catch {
      if (live()) setProblem({ message: tx('تعذر فتح الصورة. تحقق من الأذونات وحاول مرة أخرى.') });
    } finally {
      // Delete every intermediate/abandoned file we produced; keep only the applied preview.
      made.filter((uri) => uri !== photoUriRef.current).forEach(discardOwnImage);
      pickingRef.current = false;
      if (mountedRef.current) setPickingPhoto(false);
    }
  };

  const switchMode = (next: Mode | null) => {
    if (next === mode || busyRef.current) return;
    sessionRef.current += 1;
    void voice.stop(false);
    resetAnalysis();
    setMode(next);
  };

  const selectEntryMethod = (method: EntryMethod) => {
    if (method === 'barcode') return router.push('/scan');
    if (method === 'product') return router.push({ pathname: '/manual-food', params: { mode: 'label' } });
    if (method === 'library') return router.push('/(tabs)/search');
    switchMode(method);
  };

  const amountValue = parseDecimalInput(amount) ?? Number.NaN;
  let labelError = '';
  let nutrientValues = [Number.NaN, Number.NaN, Number.NaN, Number.NaN];
  try {
    const normalized = normalizeNutritionLabel({
      calories: parseDecimalInput(calories) ?? Number.NaN, protein: parseDecimalInput(protein) ?? Number.NaN,
      carbs: parseDecimalInput(carbs) ?? Number.NaN, fat: parseDecimalInput(fat) ?? Number.NaN,
    }, parseDecimalInput(labelAmount) ?? Number.NaN);
    nutrientValues = [normalized.calories, normalized.protein, normalized.carbs, normalized.fat];
  } catch (error) { labelError = error instanceof Error ? error.message : tx('راجع القيم والكمية المرجعية.'); }
  const hasNutrition = !labelError;
  const validAmount = Number.isFinite(amountValue) && amountValue > 0 && amountValue <= MAX_DIARY_AMOUNT;
  const canAdd = Boolean(!busy && analysis && name.trim() && hasNutrition && validAmount);
  const totals = scalePer100(
    { calories: nutrientValues[0], protein: nutrientValues[1], carbs: nutrientValues[2], fat: nutrientValues[3] },
    validAmount ? amountValue : 0,
  );
  const reviewingSeparateMeals = (analysis?.meals?.length ?? 0) > 1;
  const reviewItems = reviewingSeparateMeals
    ? analysis?.meals ?? []
    : analysis?.components?.length ? analysis.components : analysis?.meals ?? [];
  const isMultiMealAnalysis = reviewItems.length > 1;
  const multiMealRows = reviewItems.map((detectedMeal) => {
    const grams = parseDecimalInput(multiMealAmounts[detectedMeal.id] ?? '') ?? Number.NaN;
    const hasNutrition = [detectedMeal.calories, detectedMeal.protein, detectedMeal.carbs, detectedMeal.fat]
      .every((value) => typeof value === 'number' && Number.isFinite(value) && value >= 0);
    const valid = detectedMeal.status === 'ready' && hasNutrition && Number.isFinite(grams) && grams > 0 && grams <= MAX_DIARY_AMOUNT;
    return {
      analysis: detectedMeal,
      grams,
      valid,
      selected: selectedMultiMealIds.includes(detectedMeal.id),
      totals: valid ? scalePer100({
        calories: detectedMeal.calories!,
        protein: detectedMeal.protein!,
        carbs: detectedMeal.carbs!,
        fat: detectedMeal.fat!,
      }, grams) : null,
    };
  });
  const countedMultiMeals = multiMealRows.filter((row) => row.selected && row.valid && row.totals);
  const multiTotals = countedMultiMeals.reduce(
    (sum, row) => ({
      calories: sum.calories + row.totals!.calories,
      protein: sum.protein + row.totals!.protein,
      carbs: sum.carbs + row.totals!.carbs,
      fat: sum.fat + row.totals!.fat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );
  const readyMultiMeals = multiMealRows.filter((row) => row.analysis.status === 'ready' && row.selected);
  const hasSelectableMultiMeals = multiMealRows.some((row) => row.analysis.status === 'ready');
  const hasInvalidMultiAmount = readyMultiMeals.some((row) => !row.valid);
  const canAddMultiMeals = !busy && readyMultiMeals.length > 0 && !hasInvalidMultiAmount;
  const unit = foodAmountUnit({ nutritionBasis: basis });
  const portionFromServer = analysis ? portionAmountFrom(analysis) : '';

  const toggleMultiMeal = (id: string) => {
    setSelectedMultiMealIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  };

  const addToDiary = () => {
    if (!canAdd || !analysis || savingRef.current) return;
    savingRef.current = true;
    const confidence = edited ? undefined : analysis.status === 'ready' && analysis.sourceType !== 'unknown'
      ? analysis.confidence
      : analysis.status === 'needs_details' && analysis.sourceType !== 'unknown' ? 'low' : undefined;
    const portionNote = analysis.portionDescription && !amountEdited ? tx(' الحصة: {0}.', analysis.portionDescription) : '';
    const food: FoodProduct = {
      id: stableQuickFoodId(name, analysis.sourceId, {
        calories: nutrientValues[0],
        protein: nutrientValues[1],
        carbs: nutrientValues[2],
        fat: nutrientValues[3],
        basis,
      }),
      name: name.trim(),
      brand: '',
      calories: nutrientValues[0],
      protein: nutrientValues[1],
      carbs: nutrientValues[2],
      fat: nutrientValues[3],
      fiber: edited ? undefined : analysis.fiber ?? undefined,
      sugar: edited ? undefined : analysis.sugar ?? undefined,
      sodium: edited ? undefined : analysis.sodium ?? undefined,
      potassium: edited ? undefined : analysis.potassium ?? undefined,
      nutritionBasis: basis,
      nutritionConfidence: confidence,
      nutritionIsApproximate: analysis.sourceType === 'estimate' || analysis.confidence === 'low' ? true : undefined,
      nutritionConfidenceReason: !edited && analysis.sourceType !== 'unknown' && analysis.status !== 'unreadable'
        ? `${analysis.notes}${portionNote}${analysis.sourceUrl ? ` ${analysis.sourceUrl}` : ''}`
        : undefined,
      nutritionComplete: true,
      source: 'manual',
    };
    addFood(food, meal, amountValue, diaryDateRef.current, { saveAsCustom: false });
    setSavedMeal({ date: diaryDateRef.current, meal });
    // Drop media before leaving; nothing about the photo or audio is stored.
    setOwnPhoto('', '');
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    setSavedMessage(tx('كفو عليك! انحفظت وجبتك — استمر على هالمستوى'));
  };

  const addMultiMealsToDiary = () => {
    if (!canAddMultiMeals || savingRef.current) return;
    const items = countedMultiMeals.map(({ analysis: detectedMeal, grams }) => ({
      grams,
      food: {
        id: stableQuickFoodId(detectedMeal.productName, detectedMeal.sourceId, {
          calories: detectedMeal.calories!,
          protein: detectedMeal.protein!,
          carbs: detectedMeal.carbs!,
          fat: detectedMeal.fat!,
          basis: '100g',
        }),
        name: detectedMeal.productName,
        brand: '',
        calories: detectedMeal.calories!,
        protein: detectedMeal.protein!,
        carbs: detectedMeal.carbs!,
        fat: detectedMeal.fat!,
        fiber: typeof detectedMeal.fiber === 'number' ? detectedMeal.fiber : undefined,
        sugar: typeof detectedMeal.sugar === 'number' ? detectedMeal.sugar : undefined,
        sodium: typeof detectedMeal.sodium === 'number' ? detectedMeal.sodium : undefined,
        potassium: typeof detectedMeal.potassium === 'number' ? detectedMeal.potassium : undefined,
        nutritionBasis: '100g' as const,
        nutritionConfidence: detectedMeal.confidence,
        nutritionIsApproximate: detectedMeal.sourceType === 'estimate',
        nutritionConfidenceReason: `${detectedMeal.notes}${detectedMeal.portionDescription ? tx(' الحصة: {0}.', detectedMeal.portionDescription) : ''}`,
        nutritionComplete: true as const,
        source: 'manual' as const,
        sourceId: detectedMeal.sourceId,
        sourceUrl: detectedMeal.sourceUrl,
      },
    }));
    if (!items.length) return;
    savingRef.current = true;
    addFoods(items, meal, diaryDateRef.current, { saveAsCustom: false });
    setSavedMeal({ date: diaryDateRef.current, meal });
    setOwnPhoto('', '');
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    setSavedMessage(reviewingSeparateMeals
      ? tx('انضافت {0} وجبات إلى يومك ✨', items.length)
      : tx('انضافت {0} مكونات إلى يومك ✨', items.length));
  };

  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;
  const hasInput = Boolean(analysisInput());
  const remaining = Math.max(0, Math.ceil((MAX_FOOD_RECORDING_MS - elapsed) / 1000));
  const sourceLabel = edited ? tx('قيم معدلة يدويًا')
    : analysis?.sourceType === 'catalog' ? tx('مرجع غذائي ثابت · USDA')
      : analysis?.sourceType === 'estimate' ? tx('تقدير تقريبي · ثقة منخفضة')
        : analysis?.sourceType === 'label' ? tx('قراءة بمساعدة AI · راجع الملصق')
          : analysis?.status === 'ready' ? tx('قراءة بمساعدة AI · راجع القيم') : tx('يحتاج تفاصيل إضافية');

  const openLighterSuggestions = () => {
    if (!savedMeal) return;
    setSelectedDiaryDate(savedMeal.date);
    router.push({
      pathname: '/meal-suggestions',
      params: { focusDate: savedMeal.date, focusMeal: savedMeal.meal },
    });
  };

  const closeSavedPrompt = () => {
    setSavedMessage('');
    setSavedMeal(null);
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  };

  const mealPicker = (
    <View style={logicalStyle(styles.mealPicker)}>
          {mealOptions.map((option) => (
        <Pressable key={option} accessibilityRole="radio" accessibilityState={{ checked: meal === option }} onPress={() => setMeal(option)} testID={`quick-food-meal-${option}`}>
          <SmallTag label={mealLabel(option)} active={meal === option} />
        </Pressable>
      ))}
    </View>
  );
  const entryMethods: { key: EntryMethod; title: string; description: string; icon: string }[] = [
    { key: 'photo', title: tx('صورة الوجبة أو المنتج'), description: tx('صوّر طبقك أو منتجك'), icon: 'camera' },
    { key: 'voice', title: tx('بالصوت'), description: tx('قل لنا وش أكلت'), icon: 'mic' },
    { key: 'text', title: tx('اكتب وصفًا'), description: tx('اكتب الوجبة ومكوناتها'), icon: 'edit-3' },
    { key: 'barcode', title: tx('امسح باركود'), description: tx('ابحث عن منتج معبأ'), icon: 'maximize' },
    { key: 'product', title: tx('ملصق العبوة'), description: tx('صوّر جدول القيم الغذائية'), icon: 'package' },
    { key: 'library', title: tx('مكتبة الأغذية'), description: tx('اختر من المنتجات المحفوظة'), icon: 'search' },
  ];

  return (
    <View style={logicalStyle([styles.screen, { backgroundColor: colors.background }])}>
      <View style={logicalStyle([styles.modalHeader, { paddingTop: topInset + 8 }])}>
        <Pressable onPress={() => router.back()} style={logicalStyle(styles.close)} accessibilityLabel={tx('إغلاق')}>
          <Feather name="x" size={21} color={colors.foreground} />
        </Pressable>
        <Text style={logicalStyle([styles.headerTitle, { color: colors.foreground }])}>
          {mode === null ? tx('سجّل وجبتك') : tx('تسجيل الوجبة')}
        </Text>
      </View>
      <KeyboardAwareScrollViewCompat
        style={logicalStyle(styles.screen)}
        contentContainerStyle={[styles.content, { paddingBottom: bottomInset + 30 }]}
        bottomOffset={70}
        keyboardShouldPersistTaps="handled"
      >
        <Heading
          title={mode ? tx('وش أكلت اليوم؟ 🍽️') : tx('سجّل وجبتك')}
          subtitle={mode
            ? tx('نقدّر الحصة بالغرام وتقدر تراجعها قبل الإضافة.')
            : tx('اختر الطريقة الأسهل لك، وتقدر تراجع القيم قبل التسجيل.')}
        />
        {mode === null ? (
          <Card style={logicalStyle(styles.entryChooser)}>
            <Text style={logicalStyle([styles.entryChooserTitle, { color: colors.foreground }])}>{tx('كيف تحب تسجل وجبتك؟')}</Text>
            <View style={logicalStyle(styles.entryMethodGrid)}>
              {entryMethods.map((method) => (
                <Pressable
                  key={method.key}
                  accessibilityRole="button"
                  accessibilityLabel={`${method.title}. ${method.description}`}
                  onPress={() => selectEntryMethod(method.key)}
                  style={logicalStyle(({ pressed }) => [
                    styles.entryMethod,
                    { backgroundColor: colors.muted, borderColor: colors.border, opacity: pressed ? 0.75 : 1 },
                  ])}
                  testID={`meal-entry-${method.key}`}
                >
                  <View style={logicalStyle([styles.entryMethodIcon, { backgroundColor: colors.card }])}>
                    <Feather name={method.icon as React.ComponentProps<typeof Feather>['name']} size={18} color={colors.primary} />
                  </View>
                  <Text style={logicalStyle([styles.entryMethodTitle, { color: colors.foreground }])}>{method.title}</Text>
                  <Text numberOfLines={2} style={logicalStyle([styles.entryMethodDescription, { color: colors.mutedForeground }])}>{method.description}</Text>
                </Pressable>
              ))}
            </View>
          </Card>
        ) : (
          <>
        <MotivationBanner topic="food" compact />

        <View style={logicalStyle([styles.segment, { backgroundColor: colors.muted }])} accessibilityRole="tablist">
          {MODES.map((m) => {
            const active = mode === m.key;
            return (
              <Pressable
                key={m.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: active, disabled: busy || transcribing }}
                onPress={() => switchMode(m.key)}
                style={logicalStyle([styles.segmentItem, active && { backgroundColor: colors.card }])}
                testID={`quick-food-mode-${m.key}`}
              >
                <Feather name={m.icon} size={15} color={active ? colors.primary : colors.mutedForeground} />
                <Text style={logicalStyle([styles.segmentText, { color: active ? colors.foreground : colors.mutedForeground }])}>{m.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Card style={logicalStyle(styles.inputCard)}>
          {mode === 'text' ? (
            <Field
              label={tx('الوجبة ومكوناتها')}
              value={description}
              onChangeText={(v) => { setDescription(v); resetAnalysis(); }}
              placeholder={tx('مثال: صحن كبسة دجاج وسلطة ولبن')}
              multiline
              maxLength={1200}
              returnKeyType="default"
              style={logicalStyle(styles.descriptionInput)}
              testID="quick-food-description"
            />
          ) : null}

          {mode === 'photo' ? (
            <>
              {photoUri ? (
                <View style={logicalStyle(styles.photoWrap)}>
                  <Image source={{ uri: photoUri }} style={logicalStyle([styles.photo, { backgroundColor: colors.muted }])} contentFit="cover" />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={tx('إزالة الصورة')}
                    onPress={() => { resetAnalysis(); setOwnPhoto('', ''); }}
                    style={logicalStyle([styles.removePhoto, { backgroundColor: colors.card }])}
                    testID="quick-food-photo-remove"
                  >
                    <Feather name="x" size={16} color={colors.destructive} />
                  </Pressable>
                </View>
              ) : (
                <View style={logicalStyle([styles.photoEmpty, { borderColor: colors.border }])}>
                  <Feather name="aperture" size={22} color={colors.mutedForeground} />
                  <Text style={logicalStyle([styles.hint, { color: colors.mutedForeground }])}>{tx('صوّر الطبق من الأعلى ليظهر حجمه كاملًا.')}</Text>
                </View>
              )}
              <View style={logicalStyle(styles.photoActions)}>
                {(['camera', 'library'] as const).map((src) => (
                  <Pressable
                    key={src}
                    accessibilityRole="button"
                    disabled={pickingPhoto || busy}
                    onPress={() => void choosePhoto(src)}
                    style={logicalStyle([styles.photoButton, { backgroundColor: colors.muted, opacity: pickingPhoto || busy ? 0.55 : 1 }])}
                    testID={`quick-food-photo-${src}`}
                  >
                    <Feather name={src === 'camera' ? 'camera' : 'image'} size={16} color={colors.primary} />
                    <Text style={logicalStyle([styles.photoButtonText, { color: colors.foreground }])}>{src === 'camera' ? tx('صوّر الوجبة') : tx('من المعرض')}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={logicalStyle([styles.hint, { color: colors.mutedForeground }])}>
                {tx('اختر ما تعرفه لتحسين التقدير. لا تضيف هذه الاختيارات قيمة غذائية ثابتة تلقائيًا.')}
              </Text>
              {[
                {
                  title: tx('طريقة التحضير'),
                  key: 'preparation' as const,
                  selected: photoContext.preparation,
                  options: [
                    ['grilled', tx('مشوي')],
                    ['fried', tx('مقلي')],
                    ['boiled', tx('مسلوق')],
                    ['baked', tx('بالفرن')],
                  ],
                },
                {
                  title: tx('الإضافات'),
                  key: 'additions' as const,
                  selected: photoContext.additions,
                  options: [
                    ['oil', tx('في زيت')],
                    ['sauce', tx('مع صوص')],
                    ['none', tx('بدون زيت أو صوص')],
                  ],
                },
                {
                  title: tx('حجم الحصة'),
                  key: 'portion' as const,
                  selected: photoContext.portion,
                  options: [
                    ['small', tx('صغير')],
                    ['medium', tx('وسط')],
                    ['large', tx('كبير')],
                    ['half_plate', tx('نصف الصحن')],
                  ],
                },
              ].map((section) => (
                <View key={section.key} style={logicalStyle(styles.contextGroup)}>
                  <Text style={logicalStyle([styles.contextHeading, { color: colors.foreground }])}>{section.title}</Text>
                  <View style={logicalStyle(styles.identifiedFoodsList)}>
                    {section.options.map(([value, label]) => {
                      const active = section.selected === value;
                      return (
                        <Pressable
                          key={value}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                          onPress={() => togglePhotoContext(section.key, value)}
                          style={logicalStyle([
                            styles.contextChip,
                            {
                              borderColor: active ? colors.primary : colors.border,
                              backgroundColor: active ? colors.secondary : colors.card,
                            },
                          ])}
                        >
                          <Text style={logicalStyle({ color: active ? colors.primary : colors.foreground, fontSize: 12, fontWeight: '700' })}>
                            {label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ))}
              <Field
                label={tx('اسم الوجبة أو ملاحظة (اختياري)')}
                value={photoNote}
                onChangeText={(v) => { setPhotoNote(v); resetAnalysis(); }}
                placeholder={tx('مثال: ماكدونالدز، بيتزا، أو الأرز نصف الصحن')}
                multiline
                maxLength={1200}
                testID="quick-food-photo-note"
              />
              {photoCatalogMatches.length > 0 ? (
                <Card style={logicalStyle({ gap: 8, padding: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.secondary })}>
                  <Text style={logicalStyle({ color: colors.foreground, fontSize: 13, fontWeight: '800', textAlign: 'right' })}>
                    {tx('مطابقات من الكتالوج (أضفها فوراً)')}
                  </Text>
                  {photoCatalogMatches.map((item) => {
                    const amount = defaultFoodAmount(item);
                    const unit = foodAmountUnit(item);
                    const sourceSummary = item.nutritionConfidenceReason?.startsWith('مصدر ثانوي:')
                      ? tx('مصدر ثانوي · راجع المصدر')
                      : `${item.protein} ${tx('غ بروتين')}`;
                    return (
                      <Pressable
                        key={item.id}
                        accessibilityRole="button"
                        accessibilityLabel={tx('إضافة {0}', item.name)}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          addFood(item, meal, amount, diaryDateRef.current, { saveAsCustom: false });
                          setSavedMessage(tx('تمت إضافة «{0}» ({1} سعرة) إلى {2}', item.name, item.calories, mealLabel(meal)));
                          setSavedMeal({ date: diaryDateRef.current, meal });
                        }}
                        style={logicalStyle(({ pressed }) => ({
                          flexDirection: 'row-reverse',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                          paddingVertical: 8,
                          paddingHorizontal: 10,
                          borderRadius: 12,
                          borderWidth: 1,
                          borderColor: colors.border,
                          backgroundColor: colors.card,
                          opacity: pressed ? 0.78 : 1,
                        }))}
                      >
                        <View style={logicalStyle({ flex: 1, alignItems: 'flex-end', gap: 2 })}>
                          <Text numberOfLines={1} style={logicalStyle({ color: colors.foreground, fontSize: 13, fontWeight: '700', textAlign: 'right' })}>
                            {item.name}
                          </Text>
                          <Text numberOfLines={1} style={logicalStyle({ color: colors.mutedForeground, fontSize: 11, textAlign: 'right' })}>
                            {item.brand} · {item.calories} {tx('سعرة')} · {sourceSummary} / {amount} {unit}
                          </Text>
                        </View>
                        <View style={logicalStyle({ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, backgroundColor: colors.primary })}>
                          <Text style={logicalStyle({ color: colors.primaryForeground, fontSize: 11, fontWeight: '800' })}>
                            {tx('إضافة')}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </Card>
              ) : null}
            </>
          ) : null}

          {mode === 'voice' ? (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={voice.recording ? tx('إيقاف التسجيل') : tx('بدء التسجيل')}
                disabled={transcribing || busy}
                onPress={() => void toggleRecording()}
                style={logicalStyle([styles.voiceButton, {
                  backgroundColor: voice.recording ? colors.destructive : colors.primary,
                  opacity: transcribing || busy ? 0.55 : 1,
                }])}
                testID="quick-food-voice"
              >
                {transcribing ? <ActivityIndicator color={colors.primaryForeground} /> : (
                  <Feather name={voice.recording ? 'square' : 'mic'} size={18} color={colors.primaryForeground} />
                )}
                <Text style={logicalStyle([styles.voiceText, { color: colors.primaryForeground }])}>
                  {transcribing ? tx('نحوّل كلامك إلى نص…') : voice.recording ? tx('أوقف التسجيل · {0} ث', remaining) : transcript ? tx('سجّل من جديد') : tx('اضغط وقل وش أكلت')}
                </Text>
              </Pressable>
              <Text style={logicalStyle([styles.hint, { color: colors.mutedForeground }])}>
                {voice.recording ? tx('جاري التسجيل على جهازك.') : hasLocalAudio ? tx('جارٍ تحويل التسجيل إلى نص…') : tx('اضغط لتسجيل وصفك.')}
              </Text>
              {problem && !voice.recording ? <Text accessibilityLiveRegion="polite" style={logicalStyle([styles.warning, { color: colors.destructive }])}>{problem.message}</Text> : null}
              {hasLocalAudio && !voice.recording ? (
                <ActionButton title={transcribing ? tx('جارٍ تحويل التسجيل…') : tx('حوّل التسجيل إلى نص')}
                  disabled={transcribing} onPress={() => void transcribe(pendingAudio.current, recordSessionRef.current, ownerRef.current)}
                  testID="quick-food-transcribe" />
              ) : null}
              {transcript || (!voice.recording && !transcribing && analysis) ? (
                <Field
                  label={tx('النص المسموع (عدّله إن لزم)')}
                  value={transcript}
                  onChangeText={(v) => { setTranscript(v); resetAnalysis(); }}
                  multiline
                  maxLength={1200}
                  style={logicalStyle(styles.descriptionInput)}
                  testID="quick-food-transcript"
                />
              ) : null}
            </>
          ) : null}

          <ActionButton
            title={mode === 'photo' ? tx('قدّر الوجبة من الصورة') : tx('احسب الماكروز')}
            onPress={() => void runAnalysis()}
            loading={busy}
            disabled={busy || transcribing || voice.recording || !hasInput}
            icon={<Feather name="zap" size={17} color={colors.primaryForeground} />}
            testID="quick-food-analyze"
          />

          {problem ? (
            <View style={logicalStyle([styles.problem, { backgroundColor: colors.muted }])} accessibilityRole="alert">
              <Feather name="alert-circle" size={15} color={colors.destructive} />
              <View style={logicalStyle(styles.problemBody)}>
                <Text style={logicalStyle([styles.problemText, { color: colors.foreground }])}>{problem.message}</Text>
                {problem.action ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.push(problem.action === 'subscribe' ? '/subscription' : isSignedIn === true ? '/sign-in' : '/sign-up')}
                    testID="quick-food-problem-action"
                  >
                    <Text style={logicalStyle([styles.problemLink, { color: colors.primary }])}>
                      {problem.action === 'subscribe'
                        ? tx('اطّلع على الاشتراك')
                        : isSignedIn === true ? tx('تسجيل الدخول') : tx('إنشاء حساب مجاني')}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          ) : null}
        </Card>

        {busy ? (
          <Card style={logicalStyle(styles.resultCard)}>
            <View style={logicalStyle([styles.skeleton, { width: '55%', backgroundColor: colors.muted }])} />
            <View style={logicalStyle([styles.skeleton, { width: '80%', backgroundColor: colors.muted }])} />
            <View style={logicalStyle(styles.portionGrid)}>
              {[0, 1, 2, 3].map((i) => <View key={i} style={logicalStyle([styles.portionTile, { backgroundColor: colors.muted }])} />)}
            </View>
          </Card>
        ) : null}

        {analysis && isMultiMealAnalysis ? (
          <>
            <Card style={logicalStyle(styles.resultCard)}>
              <View style={logicalStyle(styles.resultHeading)}>
                <View style={logicalStyle([styles.resultIcon, { backgroundColor: colors.accent }])}>
                  <Feather name="layers" size={18} color={colors.accentForeground} />
                </View>
                <View style={logicalStyle(styles.resultHeadingText)}>
                  <Text style={logicalStyle([styles.foodName, { color: colors.foreground }])}>
                    {reviewingSeparateMeals ? tx('وجبات منفصلة في الصورة') : tx('مكونات الوجبة في الصورة')}
                  </Text>
                  <Text style={logicalStyle([styles.basisText, { color: colors.mutedForeground }])}>
                    {analysis.notes}
                  </Text>
                </View>
              </View>
              <Text style={logicalStyle([styles.analysisNote, { color: colors.mutedForeground }])}>
                {reviewingSeparateMeals
                  ? tx('اختر الوجبات التي أكلتها وعدّل الكميات قبل الإضافة.')
                  : tx('حدّد ما أكلته، وأزل المكونات غير الموجودة، وعدّل الكمية التقريبية قبل الإضافة.')}
              </Text>
              <Text style={logicalStyle([styles.identifiedFoodsTitle, { color: colors.mutedForeground }])}>
                {reviewingSeparateMeals ? tx('إجمالي الوجبات المحددة') : tx('إجمالي المكونات المحددة')}
              </Text>
              {countedMultiMeals.length ? (
                <View style={logicalStyle(styles.portionGrid)}>
                  <View style={logicalStyle([styles.portionTile, { backgroundColor: colors.secondary }])}>
                    <Text style={logicalStyle([styles.multiTotalCalories, { color: colors.primary }])}>
                      {Math.round(multiTotals.calories)}
                    </Text>
                    <Text style={logicalStyle([styles.portionLabel, { color: colors.secondaryForeground }])}>{tx('سعرة')}</Text>
                  </View>
                  <View style={logicalStyle([styles.portionTile, { backgroundColor: colors.muted }])}>
                    <Text style={logicalStyle([styles.portionValue, { color: colors.protein }])}>{displayMacro(multiTotals.protein)}</Text>
                    <Text style={logicalStyle([styles.portionLabel, { color: colors.mutedForeground }])}>{tx('بروتين غ')}</Text>
                  </View>
                  <View style={logicalStyle([styles.portionTile, { backgroundColor: colors.muted }])}>
                    <Text style={logicalStyle([styles.portionValue, { color: colors.carbs }])}>{displayMacro(multiTotals.carbs)}</Text>
                    <Text style={logicalStyle([styles.portionLabel, { color: colors.mutedForeground }])}>{tx('كارب غ')}</Text>
                  </View>
                  <View style={logicalStyle([styles.portionTile, { backgroundColor: colors.muted }])}>
                    <Text style={logicalStyle([styles.portionValue, { color: colors.fat }])}>{displayMacro(multiTotals.fat)}</Text>
                    <Text style={logicalStyle([styles.portionLabel, { color: colors.mutedForeground }])}>{tx('دهون غ')}</Text>
                  </View>
                </View>
              ) : (
                <Text style={logicalStyle([styles.warning, { color: colors.mutedForeground }])}>
                  {hasSelectableMultiMeals
                    ? reviewingSeparateMeals
                      ? tx('اختر الوجبات التي أكلتها لعرض الإجمالي.')
                      : tx('اختر المكونات التي أكلتها لعرض الإجمالي.')
                    : reviewingSeparateMeals
                      ? tx('لا توجد وجبات مكتملة لعرض الإجمالي بعد.')
                      : tx('لا توجد مكونات مكتملة لعرض الإجمالي بعد.')}
                </Text>
              )}
              {hasInvalidMultiAmount ? (
                <Text style={logicalStyle([styles.warning, { color: colors.destructive }])}>
                  {reviewingSeparateMeals
                    ? tx('أدخل كمية صالحة لكل وجبة مكتملة لاحتساب الإجمالي.')
                    : tx('أدخل كمية صالحة لكل مكوّن محدد لاحتساب الإجمالي.')}
                </Text>
              ) : null}
            </Card>

            {multiMealRows.map(({ analysis: detectedMeal, grams, valid, selected, totals: mealTotals }, index) => (
              <Card key={detectedMeal.id} style={logicalStyle(styles.resultCard)}>
                <View style={logicalStyle(styles.resultHeading)}>
                  <View style={logicalStyle([styles.resultIcon, { backgroundColor: detectedMeal.status === 'ready' ? colors.accent : colors.muted }])}>
                    <Feather name={detectedMeal.status === 'ready' ? 'check' : 'help-circle'} size={17} color={detectedMeal.status === 'ready' ? colors.accentForeground : colors.mutedForeground} />
                  </View>
                  <View style={logicalStyle(styles.resultHeadingText)}>
                    <Text style={logicalStyle([styles.foodName, { color: colors.foreground }])}>{detectedMeal.productName}</Text>
                    {detectedMeal.portionDescription ? (
                      <Text style={logicalStyle([styles.basisText, { color: colors.mutedForeground }])}>
                        {tx('الحصة المقدّرة: {0}', detectedMeal.portionDescription)}
                      </Text>
                    ) : null}
                  </View>
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected, disabled: detectedMeal.status !== 'ready' }}
                    accessibilityLabel={tx('إضافة {0} إلى إجمالي الوجبة', detectedMeal.productName)}
                    disabled={detectedMeal.status !== 'ready'}
                    onPress={() => toggleMultiMeal(detectedMeal.id)}
                    style={logicalStyle([
                      styles.componentCheckbox,
                      { borderColor: selected ? colors.primary : colors.border, backgroundColor: selected ? colors.primary : colors.card },
                    ])}
                    testID={`quick-food-component-toggle-${index + 1}`}
                  >
                    {selected ? <Feather name="check" size={15} color={colors.primaryForeground} /> : null}
                  </Pressable>
                </View>
                {detectedMeal.identifiedFoods.length > 1
                  || (detectedMeal.identifiedFoods.length === 1 && detectedMeal.identifiedFoods[0] !== detectedMeal.productName) ? (
                  <View style={logicalStyle(styles.identifiedFoodsList)}>
                    {detectedMeal.identifiedFoods.slice(0, 8).map((food, foodIndex) => (
                      <SmallTag key={`${detectedMeal.id}-${food}-${foodIndex}`} label={food} />
                    ))}
                  </View>
                ) : null}
                <SmallTag
                  label={detectedMeal.status === 'ready' ? tx('تقدير تقريبي · ثقة منخفضة') : tx('يحتاج تفاصيل إضافية')}
                  active={detectedMeal.status === 'ready'}
                />
                {detectedMeal.status === 'ready' ? (
                  <>
                    {selected ? (
                      <>
                        <Field
                          label={tx('الكمية التقريبية التي أكلتها ({0})', tx('غ'))}
                          value={multiMealAmounts[detectedMeal.id] ?? ''}
                          onChangeText={(value) => setMultiMealAmounts((current) => ({ ...current, [detectedMeal.id]: value }))}
                          keyboardType="decimal-pad"
                          hint={tx('تقدير بصري من الصورة؛ عدّله إذا تعرف الوزن الفعلي.')}
                          testID={`quick-food-meal-amount-${index + 1}`}
                        />
                      </>
                    ) : (
                      <Text style={logicalStyle([styles.analysisNote, { color: colors.mutedForeground }])}>
                        {tx('لن يدخل هذا المكوّن في الإجمالي.')}
                      </Text>
                    )}
                    {selected && valid && mealTotals ? (
                      <View style={logicalStyle(styles.portionGrid)}>
                        <View style={logicalStyle([styles.portionTile, { backgroundColor: colors.muted }])}>
                          <Text style={logicalStyle([styles.portionValue, { color: colors.foreground }])}>{Math.round(mealTotals.calories)}</Text>
                          <Text style={logicalStyle([styles.portionLabel, { color: colors.mutedForeground }])}>{tx('سعرة')}</Text>
                        </View>
                        <View style={logicalStyle([styles.portionTile, { backgroundColor: colors.muted }])}>
                          <Text style={logicalStyle([styles.portionValue, { color: colors.protein }])}>{displayMacro(mealTotals.protein)}</Text>
                          <Text style={logicalStyle([styles.portionLabel, { color: colors.mutedForeground }])}>{tx('بروتين غ')}</Text>
                        </View>
                        <View style={logicalStyle([styles.portionTile, { backgroundColor: colors.muted }])}>
                          <Text style={logicalStyle([styles.portionValue, { color: colors.carbs }])}>{displayMacro(mealTotals.carbs)}</Text>
                          <Text style={logicalStyle([styles.portionLabel, { color: colors.mutedForeground }])}>{tx('كارب غ')}</Text>
                        </View>
                        <View style={logicalStyle([styles.portionTile, { backgroundColor: colors.muted }])}>
                          <Text style={logicalStyle([styles.portionValue, { color: colors.fat }])}>{displayMacro(mealTotals.fat)}</Text>
                          <Text style={logicalStyle([styles.portionLabel, { color: colors.mutedForeground }])}>{tx('دهون غ')}</Text>
                        </View>
                      </View>
                    ) : selected ? (
                      <Text style={logicalStyle([styles.warning, { color: colors.destructive }])}>
                        {tx('أدخل كمية أكبر من صفر.')}
                      </Text>
                    ) : null}
                  </>
                ) : (
                  <Text style={logicalStyle([styles.analysisNote, { color: colors.mutedForeground }])}>
                    {detectedMeal.notes}
                  </Text>
                )}
                {detectedMeal.status === 'ready' && detectedMeal.notes ? (
                  <Text style={logicalStyle([styles.analysisNote, { color: colors.mutedForeground }])}>{detectedMeal.notes}</Text>
                ) : null}
              </Card>
            ))}

            <Card style={logicalStyle(styles.mealCard)}>
              <Text style={logicalStyle([styles.mealLabel, { color: colors.foreground }])}>
                {tx('إلى أي وجبة أضيف الوجبات المحسوبة؟')}
              </Text>
              {mealPicker}
              <ActionButton
                title={canAddMultiMeals
                  ? reviewingSeparateMeals
                    ? tx('أضف {0} وجبات محسوبة إلى يومي', countedMultiMeals.length)
                    : tx('أضف {0} مكونات إلى يومي ✨', countedMultiMeals.length)
                  : readyMultiMeals.length
                    ? reviewingSeparateMeals
                      ? tx('أكمل أوزان الوجبات المحددة')
                      : tx('أكمل كميات المكونات المحددة')
                    : hasSelectableMultiMeals
                      ? reviewingSeparateMeals
                        ? tx('اختر الوجبات التي أكلتها')
                        : tx('اختر المكونات التي أكلتها')
                      : reviewingSeparateMeals
                        ? tx('لا توجد وجبات مكتملة للحفظ')
                        : tx('لا توجد مكونات مكتملة للحفظ')}
                onPress={addMultiMealsToDiary}
                disabled={!canAddMultiMeals}
                icon={<Feather name="plus" size={17} color={colors.primaryForeground} />}
                testID="quick-food-add-meals"
              />
            </Card>
          </>
        ) : null}

        {analysis && !isMultiMealAnalysis ? (
          <>
            <Card style={logicalStyle(styles.resultCard)}>
              <View style={logicalStyle(styles.resultHeading)}>
                <View style={logicalStyle([styles.resultIcon, { backgroundColor: colors.accent }])}>
                  <Feather name={analysis.sourceType === 'catalog' ? 'check-circle' : 'activity'} size={18} color={colors.accentForeground} />
                </View>
                <View style={logicalStyle(styles.resultHeadingText)}>
                  <Text style={logicalStyle([styles.foodName, { color: colors.foreground }])}>{name || tx('نتيجة التحليل')}</Text>
                  <Text style={logicalStyle([styles.basisText, { color: colors.mutedForeground }])}>
                    {analysis.portionDescription ? tx('الحصة المقدّرة: {0}', analysis.portionDescription) : tx('القيم الأساسية لكل 100 {0}', unit)}
                  </Text>
                </View>
              </View>
              {analysis.identifiedFoods?.length ? (
                <View style={logicalStyle(styles.identifiedFoodsBlock)}>
                  <Text style={logicalStyle([styles.identifiedFoodsTitle, { color: colors.mutedForeground }])}>
                    {tx('الأطعمة التي تعرّفنا عليها')}
                  </Text>
                  <View style={logicalStyle(styles.identifiedFoodsList)}>
                    {analysis.identifiedFoods.slice(0, 12).map((food, index) => (
                      <SmallTag key={`${food}-${index}`} label={food} />
                    ))}
                  </View>
                </View>
              ) : null}
              <SmallTag label={sourceLabel} active={!edited && analysis.status === 'ready' && analysis.confidence !== 'low'} />
              {analysis.notes ? <Text style={logicalStyle([styles.analysisNote, { color: colors.mutedForeground }])}>{analysis.notes}</Text> : null}
              {analysis.missingDetails.length > 0 ? (
                <Text style={logicalStyle([styles.warning, { color: colors.destructive }])}>{analysis.missingDetails.join(tx('، '))}</Text>
              ) : null}

              <View style={logicalStyle([styles.massRow, { borderColor: colors.border }])}>
                <View style={logicalStyle(styles.massField)}>
                  <Field
                    label={tx('الكمية التي أكلتها ({0})', unit)}
                    value={amount}
                    onChangeText={(v) => { setAmount(v); setAmountEdited(true); }}
                    keyboardType="decimal-pad"
                    placeholder={tx('مثال: 350')}
                    testID="quick-food-amount"
                  />
                </View>
                <Text style={logicalStyle([styles.massHint, { color: colors.mutedForeground }])}>
                  {portionFromServer
                    ? amountEdited ? tx('عدّلت الكمية · التقدير كان {0} {1}', portionFromServer, unit) : tx('كمية تقريبية من التحليل · عدّلها إن عرفت الوزن')
                    : tx('لم نقدّر الحصة. أدخل الكمية بوحدة {0}.', unit)}
                </Text>
                {Number(portionFromServer) > 0 ? (
                  <View style={logicalStyle(styles.quickPortionGroup)}>
                    <Text style={logicalStyle([styles.contextHeading, { color: colors.mutedForeground }])}>
                      {tx('تعديل سريع للحصة')}
                    </Text>
                    <View style={logicalStyle(styles.identifiedFoodsList)}>
                      {[
                        { factor: 0.5, label: tx('نصف') },
                        { factor: 0.75, label: tx('ثلاثة أرباع') },
                        { factor: 1, label: tx('الحصة المقدرة') },
                        { factor: 1.25, label: tx('أكبر قليلًا') },
                        { factor: 1.5, label: tx('مرة ونصف') },
                      ].map(({ factor, label }) => {
                        const selected = Math.abs(Number(amount) - Number(portionFromServer) * factor) < 0.1;
                        return (
                          <Pressable
                            key={factor}
                            accessibilityRole="button"
                            accessibilityState={{ selected }}
                            onPress={() => {
                              setAmount(String(Math.round(Number(portionFromServer) * factor)));
                              setAmountEdited(true);
                            }}
                            style={logicalStyle([
                              styles.contextChip,
                              {
                                borderColor: selected ? colors.primary : colors.border,
                                backgroundColor: selected ? colors.secondary : colors.card,
                              },
                            ])}
                            testID={`quick-food-portion-${factor}`}
                          >
                            <Text style={logicalStyle({ color: selected ? colors.primary : colors.foreground, fontSize: 12, fontWeight: '700' })}>
                              {label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ) : null}
              </View>

              {validAmount && hasNutrition ? (
                <View style={logicalStyle(styles.portionGrid)}>
                  <View style={logicalStyle([styles.portionTile, { backgroundColor: colors.muted }])}>
                    <Text style={logicalStyle([styles.portionValue, { color: colors.foreground }])}>{Math.round(totals.calories)}</Text>
                    <Text style={logicalStyle([styles.portionLabel, { color: colors.mutedForeground }])}>{tx('سعرة')}</Text>
                  </View>
                  <View style={logicalStyle([styles.portionTile, { backgroundColor: colors.muted }])}>
                    <Text style={logicalStyle([styles.portionValue, { color: colors.protein }])}>{displayMacro(totals.protein)}</Text>
                    <Text style={logicalStyle([styles.portionLabel, { color: colors.mutedForeground }])}>{tx('بروتين غ')}</Text>
                  </View>
                  <View style={logicalStyle([styles.portionTile, { backgroundColor: colors.muted }])}>
                    <Text style={logicalStyle([styles.portionValue, { color: colors.carbs }])}>{displayMacro(totals.carbs)}</Text>
                    <Text style={logicalStyle([styles.portionLabel, { color: colors.mutedForeground }])}>{tx('كارب غ')}</Text>
                  </View>
                  <View style={logicalStyle([styles.portionTile, { backgroundColor: colors.muted }])}>
                    <Text style={logicalStyle([styles.portionValue, { color: colors.fat }])}>{displayMacro(totals.fat)}</Text>
                    <Text style={logicalStyle([styles.portionLabel, { color: colors.mutedForeground }])}>{tx('دهون غ')}</Text>
                  </View>
                </View>
              ) : (
                <Text style={logicalStyle([styles.warning, { color: colors.mutedForeground }])}>
                  {validAmount ? tx('القيم غير مكتملة بعد. افتح التعديل وأكمل الماكروز لكل 100.') : tx('أدخل الكمية لعرض ماكروز الوجبة.')}
                </Text>
              )}
              <Text style={logicalStyle([styles.basisText, { color: colors.mutedForeground }])}>
                {tx('لكل 100 ')}{unit}: {hasNutrition ? Math.round(nutrientValues[0]) : '—'} {tx(' سعرة · بروتين ')}{hasNutrition ? displayMacro(nutrientValues[1]) : '—'} {tx(' · كارب ')}{hasNutrition ? displayMacro(nutrientValues[2]) : '—'} {tx(' · دهون ')}{hasNutrition ? displayMacro(nutrientValues[3]) : '—'}
              </Text>

              <View style={logicalStyle(styles.resultActions)}>
                {analysis.status !== 'ready' ? (
                  <ActionButton title={tx('ابحث في مكتبة المنتجات')} secondary onPress={() => router.push('/(tabs)/search')} />
                ) : null}
                <ActionButton
                  title={editMode ? tx('إخفاء التعديل') : tx('تعديل القيم لكل 100')}
                  onPress={() => setEditMode((v) => !v)}
                  secondary
                  icon={<Feather name="edit-3" size={16} color={colors.secondaryForeground} />}
                  testID="quick-food-edit"
                />
              </View>
            </Card>

            {editMode ? (
              <Card style={logicalStyle(styles.editCard)}>
                <Heading title={tx('راجع أو عدّل')} subtitle={tx('اكتب القيم للكمية التي تعرفها، وسنحوّلها تلقائيًا.')} />
                <Field label={tx('اسم الوجبة')} value={name} onChangeText={(v) => { setName(v); setEdited(true); }} placeholder={tx('مثال: كبسة دجاج')} maxLength={120} testID="quick-food-name" />
                <Field label={tx('هذه القيم تخص كمية ({0})', unit)} value={labelAmount} onChangeText={(v) => { setLabelAmount(v); setEdited(true); }}
                  keyboardType="decimal-pad" testID="quick-food-label-amount" />
                <Field label={tx('السعرات للكمية المحددة')} value={calories} onChangeText={(v) => { setCalories(v); setEdited(true); }} keyboardType="decimal-pad" placeholder="0" testID="quick-food-calories" />
                <Field label={tx('البروتين (غ) للكمية المحددة')} value={protein} onChangeText={(v) => { setProtein(v); setEdited(true); }} keyboardType="decimal-pad" placeholder="0" testID="quick-food-protein" />
                <Field label={tx('الكربوهيدرات (غ) للكمية المحددة')} value={carbs} onChangeText={(v) => { setCarbs(v); setEdited(true); }} keyboardType="decimal-pad" placeholder="0" testID="quick-food-carbs" />
                <Field label={tx('الدهون (غ) للكمية المحددة')} value={fat} onChangeText={(v) => { setFat(v); setEdited(true); }} keyboardType="decimal-pad" placeholder="0" testID="quick-food-fat" />
                {labelError ? <Text style={logicalStyle([styles.warning, { color: colors.destructive }])}>{labelError}</Text> : null}
                <Text style={logicalStyle([styles.disclaimer, { color: colors.mutedForeground }])}>
                  {analysis.sourceType === 'estimate' ? tx('تقدير من الذكاء الاصطناعي وليس قيمة مؤكدة.') : tx('تأكد من القيم قبل الإضافة.')}
                </Text>
              </Card>
            ) : null}

            <Card style={logicalStyle(styles.mealCard)}>
              <Text style={logicalStyle([styles.mealLabel, { color: colors.foreground }])}>{tx('إلى أي وجبة أضيفها؟')}</Text>
              {mealPicker}
              <ActionButton
                title={canAdd ? tx('أضفها إلى يومي') : tx('أكمل البيانات للإضافة')}
                onPress={addToDiary}
                disabled={!canAdd}
                icon={<Feather name="plus" size={17} color={colors.primaryForeground} />}
                testID="quick-food-add"
              />
            </Card>
          </>
        ) : null}
          <Pressable
            accessibilityRole="button"
            disabled={busy || transcribing || voice.recording}
            onPress={() => switchMode(null)}
            style={logicalStyle([styles.changeEntryMethod, { borderColor: colors.border, opacity: busy || transcribing || voice.recording ? 0.5 : 1 }])}
            testID="choose-food-method-again"
          >
            <Feather name="grid" size={15} color={colors.primary} />
            <Text style={logicalStyle([styles.changeEntryMethodText, { color: colors.primary }])}>{tx('اختَر طريقة تسجيل أخرى')}</Text>
          </Pressable>
          </>
        )}
      </KeyboardAwareScrollViewCompat>
      {savedMessage ? (
        <View
          pointerEvents="auto"
          accessibilityLiveRegion="polite"
          testID="quick-food-saved-message"
          style={logicalStyle([
            styles.savedToast,
            { top: topInset + 58, backgroundColor: colors.secondary, borderColor: colors.primary },
          ])}
        >
          <View style={logicalStyle(styles.savedToastHeader)}>
            <Feather name="check-circle" size={19} color={colors.primary} />
            <Text style={logicalStyle([styles.savedToastText, { color: colors.secondaryForeground }])}>{savedMessage}</Text>
          </View>
          {savedMeal ? (
            <ActionButton
              title={tx('اقترح بديلًا أخف')}
              secondary
              onPress={openLighterSuggestions}
              icon={<Feather name="shuffle" size={16} color={colors.secondaryForeground} />}
              testID="quick-food-lighter-alternative"
            />
          ) : null}
          <Pressable
            accessibilityRole="button"
            onPress={closeSavedPrompt}
            style={logicalStyle({ alignSelf: 'flex-end', paddingHorizontal: 10, paddingVertical: 4 })}
            testID="quick-food-saved-done"
          >
            <Text style={logicalStyle({ color: colors.mutedForeground, fontSize: 12, fontWeight: '700' })}>{tx('تم')}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  modalHeader: { paddingHorizontal: 20, paddingBottom: 14, flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' },
  close: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '800' },
  content: { paddingHorizontal: 20, gap: 16 },
  entryChooser: { gap: 13 },
  entryChooserTitle: { fontSize: 15, fontWeight: '800', textAlign: 'right' },
  entryMethodGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 9 },
  entryMethod: { flexBasis: '47%', flexGrow: 1, minHeight: 112, borderWidth: 1, borderRadius: 16, padding: 11, alignItems: 'flex-end', gap: 6 },
  entryMethodIcon: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  entryMethodTitle: { fontSize: 12, fontWeight: '800', textAlign: 'right' },
  entryMethodDescription: { fontSize: 10, lineHeight: 14, textAlign: 'right', writingDirection: 'rtl' },
  changeEntryMethod: { minHeight: 38, borderWidth: 1, borderRadius: 12, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 12 },
  changeEntryMethodText: { fontSize: 11, fontWeight: '800' },
  segment: { flexDirection: 'row-reverse', borderRadius: 15, padding: 4, gap: 4 },
  segmentItem: { flex: 1, minHeight: 40, borderRadius: 12, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 6 },
  segmentText: { fontSize: 13, fontWeight: '800' },
  inputCard: { gap: 14 },
  descriptionInput: { minHeight: 94, textAlignVertical: 'top' },
  photoWrap: { position: 'relative' },
  photo: { width: '100%', height: 200, borderRadius: 18 },
  photoEmpty: { height: 120, borderRadius: 18, borderWidth: 1.5, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16 },
  removePhoto: { position: 'absolute', top: 8, left: 8, width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  photoActions: { flexDirection: 'row-reverse', gap: 9 },
  photoButton: { flex: 1, minHeight: 44, borderRadius: 13, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 7 },
  photoButtonText: { fontSize: 12, fontWeight: '700' },
  voiceButton: { minHeight: 54, borderRadius: 16, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 9, paddingHorizontal: 14 },
  voiceText: { fontSize: 14, fontWeight: '800' },
  hint: { fontSize: 11, lineHeight: 17, textAlign: 'right', writingDirection: 'rtl' },
  problem: { flexDirection: 'row-reverse', gap: 8, borderRadius: 13, padding: 11, alignItems: 'flex-start' },
  problemBody: { flex: 1, gap: 6 },
  problemText: { fontSize: 12, lineHeight: 18, textAlign: 'right', writingDirection: 'rtl' },
  problemLink: { fontSize: 12, fontWeight: '800', textAlign: 'right' },
  skeleton: { height: 14, borderRadius: 7, alignSelf: 'flex-end' },
  resultCard: { gap: 12 },
  resultHeading: { flexDirection: 'row-reverse', alignItems: 'center', gap: 11 },
  resultIcon: { width: 39, height: 39, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  resultHeadingText: { flex: 1, alignItems: 'flex-end', gap: 3 },
  foodName: { fontSize: 16, fontWeight: '800', textAlign: 'right' },
  basisText: { fontSize: 11, textAlign: 'right', writingDirection: 'rtl' },
  identifiedFoodsBlock: { gap: 7, alignItems: 'flex-end' },
  identifiedFoodsTitle: { fontSize: 11, textAlign: 'right', writingDirection: 'rtl' },
  identifiedFoodsList: { flexDirection: 'row-reverse', flexWrap: 'wrap', justifyContent: 'flex-start', gap: 6 },
  contextGroup: { gap: 6 },
  contextHeading: { fontSize: 12, fontWeight: '700', textAlign: 'right', writingDirection: 'rtl' },
  contextChip: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8 },
  quickPortionGroup: { gap: 7, paddingTop: 6 },
  analysisNote: { fontSize: 12, lineHeight: 18, textAlign: 'right', writingDirection: 'rtl' },
  warning: { fontSize: 12, lineHeight: 18, textAlign: 'right', writingDirection: 'rtl' },
  massRow: { borderTopWidth: 1, borderBottomWidth: 1, paddingVertical: 10, gap: 6 },
  massField: {},
  massHint: { fontSize: 11, lineHeight: 16, textAlign: 'right', writingDirection: 'rtl' },
  portionGrid: { flexDirection: 'row-reverse', gap: 7 },
  portionTile: { flex: 1, minHeight: 68, borderRadius: 14, alignItems: 'center', justifyContent: 'center', gap: 3 },
  portionValue: { fontSize: 16, fontWeight: '800' },
  multiTotalCalories: { fontSize: 24, fontWeight: '900', fontVariant: ['tabular-nums'] },
  portionLabel: { fontSize: 10, textAlign: 'center' },
  resultActions: { gap: 9 },
  componentCheckbox: { width: 28, height: 28, borderWidth: 1.5, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  savedToast: { position: 'absolute', left: 18, right: 18, zIndex: 20, elevation: 10, borderWidth: 1, borderRadius: 16, padding: 14, gap: 9, shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 5 } },
  savedToastHeader: { flexDirection: 'row-reverse', alignItems: 'center', gap: 9 },
  savedToastText: { flex: 1, textAlign: 'right', fontSize: 14, fontWeight: '800', lineHeight: 20 },
  editCard: { gap: 14 },
  mealCard: { gap: 11 },
  mealLabel: { fontSize: 13, fontWeight: '800', textAlign: 'right' },
  mealPicker: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
  disclaimer: { fontSize: 11, lineHeight: 17, textAlign: 'right', writingDirection: 'rtl' },
});
