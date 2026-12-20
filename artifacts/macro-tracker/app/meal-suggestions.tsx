'use no memo';
import { tx, txArray, useUiLanguage, uiLocale, mealLabel , logicalStyle} from '@/lib/i18n';
import { Feather } from '@/components/SafeFeather';
import { useAuth } from '@clerk/expo';
import {
  useCreateAiRecipe,
  useImportAndAdaptAiRecipe,
  type AiRecipeReply,
  type AiRecipeImportReply,
} from '@workspace/api-client-react';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { AppText as Text } from '@/components/AppTypography';
import { ActionButton, Card, Field, Heading, Page, SectionTitle, SmallTag } from '@/components/MacroUI';
import { MotivationBanner } from '@/components/MotivationBanner';
import { useMacro, type DiaryEntry } from '@/context/MacroContext';
import { foodAmountUnit, type FoodProduct, type FoodSearchProduct } from '@/lib/foods';
import { groupEntriesByMeal, suggestedPortionGrams } from '@/lib/meal-suggestion-utils';
import { useFavorites } from '@/context/FavoritesContext';
import { allergyLabel, foodMatchesAllergies } from '@/lib/allergy-filter';
import { foodFromAiRecipeIngredient } from '@/lib/ai-recipe-to-food';
import { useColors } from '@/hooks/useColors';

type Totals = { calories: number; protein: number; carbs: number; fat: number };
type NutritionQuality = 'high' | 'medium' | 'low' | 'manual';
type MealOption = {
  id: string;
  name: string;
  date: string;
  entries: DiaryEntry[];
  totals: Totals;
  quality: NutritionQuality;
  score: number;
};
type FoodOption = {
  id: string;
  food: FoodProduct;
  grams: number;
  totals: Totals;
  quality: NutritionQuality;
  score: number;
  favorite: boolean;
  repeatCount: number;
};

function hasCompleteNutrition(food: FoodSearchProduct): food is FoodProduct {
  return 'calories' in food && 'protein' in food && 'carbs' in food && 'fat' in food;
}

const DEFAULT_MEAL_NAMES = txArray(['الفطور', 'الغداء', 'العشاء', 'وجبة خفيفة']);

function sumEntries(entries: DiaryEntry[]): Totals {
  return entries.reduce(
    (total, entry) => ({
      calories: total.calories + entry.calories,
      protein: total.protein + entry.protein,
      carbs: total.carbs + entry.carbs,
      fat: total.fat + entry.fat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );
}

function qualityForEntries(entries: DiaryEntry[]): NutritionQuality {
  const foods = entries.map((entry) => entry.food);
  if (foods.some((food) => food.source === 'Open Food Facts' && food.nutritionConfidence === 'low')) {
    return 'low';
  }
  if (foods.some((food) => food.source === 'manual')) return 'manual';
  if (foods.some((food) => food.nutritionConfidence !== 'high')) return 'medium';
  return 'high';
}

function qualityForFood(food: FoodProduct): NutritionQuality {
  if (food.source === 'manual') return 'manual';
  return food.nutritionConfidence ?? 'medium';
}

function aiMealError(error: unknown): string {
  const status = error && typeof error === 'object' && 'status' in error
    && typeof (error as { status?: unknown }).status === 'number'
    ? (error as { status: number }).status
    : undefined;
  if (status === 401) return tx('سجّل الدخول لاستخدام اقتراح الوجبات.');
  if (status === 402) return tx('اقتراح الوجبات بالذكاء الاصطناعي متاح للمشتركين.');
  if (status === 429) return tx('هناك طلب ذكاء اصطناعي آخر قيد المعالجة. انتظر قليلًا ثم أعد المحاولة.');
  if (status === 422) return tx('لم أجد وصفة مناسبة بهذا المكوّن ضمن المتبقي. جرّب مكوّنًا آخر أو غيّر الكمية.');
  if (status === 502 || status === 503) return tx('تعذر إعداد اقتراح مناسب الآن. حاول مجددًا بعد قليل.');
  return tx('تعذر الاتصال. تحقق من الإنترنت ثم أعد المحاولة.');
}

function importStatus(error: unknown) {
  return error && typeof error === 'object' && 'status' in error
    && typeof (error as { status?: unknown }).status === 'number'
    ? (error as { status: number }).status
    : undefined;
}

function fitScore(actual: Totals, target: Totals): number {
  const measures: Array<[number, number, number, number]> = [
    [actual.calories, target.calories, 0.45, 150],
    [actual.protein, target.protein, 0.30, 18],
    [actual.carbs, target.carbs, 0.15, 25],
    [actual.fat, target.fat, 0.10, 12],
  ];
  return measures.reduce((score, [value, goal, weight, floor]) => {
    const denominator = Math.max(goal, floor);
    const gap = Math.abs(value - goal) / denominator;
    const overTargetPenalty = Math.max(value - goal, 0) / denominator * 0.65;
    return score + weight * (gap + overTargetPenalty);
  }, 0);
}

function formatDate(date: string): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString(uiLocale(), {
    day: 'numeric',
    month: 'short',
  });
}

function localDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function amount(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function qualityLabel(quality: NutritionQuality): string {
  if (quality === 'high') return tx('مصدر موثوق');
  if (quality === 'medium') return tx('راجع الملصق');
  if (quality === 'manual') return tx('إدخال يدوي');
  return tx('راجع القيم الغذائية');
}

function MacroNumbers({
  totals,
  target,
  compact = false,
  hideCalories = false,
}: {
  totals: Totals;
  target?: Totals;
  compact?: boolean;
  hideCalories?: boolean;
}) {
  useUiLanguage();
  const colors = useColors();
  const metrics: Array<{ label: string; key: keyof Totals; tint: string }> = [
    { label: tx('سعرة'), key: 'calories', tint: colors.primary },
    { label: tx('بروتين'), key: 'protein', tint: colors.protein },
    { label: tx('كربوهيدرات'), key: 'carbs', tint: colors.carbs },
    { label: tx('دهون'), key: 'fat', tint: colors.fat },
  ];
  return (
    <View style={logicalStyle(styles.macroNumbers)}>
      {metrics.filter(({ key }) => !hideCalories || key !== 'calories').map(({ label, key, tint }) => (
        <View key={key} style={logicalStyle([styles.metricCell, compact && styles.metricCellCompact])}>
          <View style={logicalStyle([styles.metricDot, { backgroundColor: tint }])} />
          <Text style={logicalStyle([styles.metricValue, compact && styles.metricValueCompact, { color: colors.foreground }])}>
            {amount(Math.round(totals[key] * 10) / 10)}
            {target ? ` / ${amount(Math.round(target[key] * 10) / 10)}` : ''}
          </Text>
          <Text style={logicalStyle([styles.metricLabel, { color: colors.mutedForeground }])}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

export default function MealSuggestionsScreen() {
  const language = useUiLanguage();
  const colors = useColors();
  const { userId } = useAuth();
  const aiRecipeMutation = useCreateAiRecipe({ mutation: { gcTime: 0 } });
  const aiRecipeImportMutation = useImportAndAdaptAiRecipe({ mutation: { gcTime: 0 } });
  const { favorites } = useFavorites();
  const {
    entries,
    customFoods,
    productLibrary,
    ready,
    goals,
    personalProfile,
    mealCountGoal,
    setMealCountGoal,
    addFoods,
    removeEntry,
    selectedDiaryDate,
    setSelectedDiaryDate,
  } = useMacro();
  const { focusDate: rawFocusDate, focusMeal: rawFocusMeal } = useLocalSearchParams<{
    focusDate?: string | string[];
    focusMeal?: string | string[];
  }>();
  const focusDate = Array.isArray(rawFocusDate) ? rawFocusDate[0] : rawFocusDate;
  const focusMeal = Array.isArray(rawFocusMeal) ? rawFocusMeal[0] : rawFocusMeal;
  const handledQuickMealRef = useRef('');
  const [addedOptionIds, setAddedOptionIds] = useState<string[]>([]);
  const [addedMessage, setAddedMessage] = useState('');
  const [recipeConsent, setRecipeConsent] = useState(false);
  const [ingredientPreference, setIngredientPreference] = useState('');
  const [recipeResult, setRecipeResult] = useState<{ key: string; reply: AiRecipeReply } | null>(null);
  const [recipeProblem, setRecipeProblem] = useState<{ key: string; message: string } | null>(null);
  const [lighterMeal, setLighterMeal] = useState<MealOption | null>(null);
  const [lighterConsent, setLighterConsent] = useState(false);
  const [lighterResult, setLighterResult] = useState<{ mealId: string; reply: AiRecipeImportReply } | null>(null);
  const [lighterError, setLighterError] = useState('');
  const currentDate = selectedDiaryDate;
  const selectedDateLabel = new Date(`${currentDate}T12:00:00`).toLocaleDateString(uiLocale(), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const selectedEntries = entries.filter((entry) => entry.date === currentDate);
  const allergies = personalProfile?.allergies ?? [];
  const selectedTotals = sumEntries(selectedEntries);
  const selectedMealNames = [...new Set(selectedEntries.map((entry) => entry.meal.trim()).filter(Boolean))];
  const remainingMeals = Math.max(mealCountGoal - selectedMealNames.length, 0);
  const allocationCount = Math.max(remainingMeals, 1);
  const remaining: Totals = {
    calories: Math.max(goals.calories - selectedTotals.calories, 0),
    protein: Math.max(goals.protein - selectedTotals.protein, 0),
    carbs: Math.max(goals.carbs - selectedTotals.carbs, 0),
    fat: Math.max(goals.fat - selectedTotals.fat, 0),
  };
  const mealBudget: Totals = {
    calories: remaining.calories / allocationCount,
    protein: remaining.protein / allocationCount,
    carbs: remaining.carbs / allocationCount,
    fat: remaining.fat / allocationCount,
  };
  const overGoals: Totals = {
    calories: Math.max(selectedTotals.calories - goals.calories, 0),
    protein: Math.max(selectedTotals.protein - goals.protein, 0),
    carbs: Math.max(selectedTotals.carbs - goals.carbs, 0),
    fat: Math.max(selectedTotals.fat - goals.fat, 0),
  };
  const noRemainingMacros = Object.values(remaining).every((value) => value <= 0);
  const recipeRequestKey = JSON.stringify({
    date: currentDate, remaining, ingredientPreference: ingredientPreference.trim(), allergies, language, userId,
  });
  const suggestedRecipe = recipeResult?.key === recipeRequestKey ? recipeResult.reply.recipe : null;
  const currentRecipeProblem = recipeProblem?.key === recipeRequestKey ? recipeProblem.message : '';
  const recipeRequestPending = aiRecipeMutation.isPending;
  const canGenerateRecipe = ready && recipeConsent && remaining.calories > 0 && !recipeRequestPending;

  const mealGroups = useMemo(() => {
    const cutoffDate = new Date(`${currentDate}T12:00:00`);
    cutoffDate.setDate(cutoffDate.getDate() - 30);
    const cutoffKey = localDateKey(cutoffDate);
    return groupEntriesByMeal(entries, cutoffKey, currentDate)
      .map(({ id, date, name, entries: items }) => {
        const totals = sumEntries(items);
        return {
          id,
          name,
          date,
          entries: items,
          totals,
          quality: qualityForEntries(items),
          score: fitScore(totals, mealBudget),
        };
      })
      .sort((left, right) => right.date.localeCompare(left.date));
  }, [currentDate, entries, mealBudget.calories, mealBudget.protein, mealBudget.carbs, mealBudget.fat]);

  const selectedDateMealGroups = useMemo(
    () => mealGroups.filter((meal) => meal.date === currentDate),
    [currentDate, mealGroups],
  );
  useEffect(() => {
    if (!focusDate || !focusMeal) return;
    const focusKey = `${focusDate}:${focusMeal}`;
    if (handledQuickMealRef.current === focusKey) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(focusDate)) {
      handledQuickMealRef.current = focusKey;
      return;
    }
    if (currentDate !== focusDate) {
      setSelectedDiaryDate(focusDate);
      return;
    }
    const meal = selectedDateMealGroups.find((item) => item.name === focusMeal);
    if (!meal) return;
    handledQuickMealRef.current = focusKey;
    if (meal.quality !== 'low') {
      setLighterMeal(meal);
      setLighterConsent(false);
      setLighterResult(null);
      setLighterError('');
    }
  }, [currentDate, focusDate, focusMeal, selectedDateMealGroups, setSelectedDiaryDate]);
  const historicalMeals = mealGroups.filter((meal) => meal.date !== currentDate);
  const mealSuggestionPool = historicalMeals.length > 0 ? historicalMeals : selectedDateMealGroups;
  const mealSuggestions = [...mealSuggestionPool]
    .filter((meal) => meal.quality !== 'low')
    .filter((meal) => !meal.entries.some((entry) => foodMatchesAllergies(entry.food.name, allergies)))
    .sort((left, right) => left.score - right.score)
    .slice(0, 3);
  const excludedLowConfidenceMeals = mealSuggestionPool.filter((meal) => meal.quality === 'low').length;

  const foodSuggestions = useMemo(() => {
    const uniqueFoods = new Map<string, FoodProduct>();
    for (const food of favorites) {
      if (hasCompleteNutrition(food)) uniqueFoods.set(food.barcode || food.id, food);
    }
    for (const food of customFoods) uniqueFoods.set(food.barcode || food.id, food);
    for (const entry of entries) uniqueFoods.set(entry.food.barcode || entry.food.id, entry.food);
    const repeatCounts = new Map<string, number>();
    for (const entry of entries) {
      const key = entry.food.barcode || entry.food.id;
      repeatCounts.set(key, (repeatCounts.get(key) ?? 0) + 1);
    }
    const favoriteKeys = new Set(favorites.map((food) => food.barcode || food.id));

    if (mealBudget.calories <= 0) return [];
    const options = [...uniqueFoods.entries()]
      .filter(([, food]) => !foodMatchesAllergies(food.name, allergies))
      .map(([key, food]) => ({ key, food }))
      .filter((food) => (
        food.food.nutritionBasis !== '100ml' &&
        food.food.calories > 0 &&
        !(food.food.source === 'Open Food Facts' && food.food.nutritionConfidence === 'low')
      ))
      .map(({ key, food }) => {
        const grams = suggestedPortionGrams(food.calories, food.fat, food.carbs, mealBudget.calories);
        if (grams === null) return null;
        const scale = grams / 100;
        const totals = {
          calories: Math.round(food.calories * scale),
          protein: Math.round(food.protein * scale * 10) / 10,
          carbs: Math.round(food.carbs * scale * 10) / 10,
          fat: Math.round(food.fat * scale * 10) / 10,
        };
        return {
          id: food.id,
          food,
          grams,
          totals,
          quality: qualityForFood(food),
          score: fitScore(totals, mealBudget),
          favorite: favoriteKeys.has(key),
          repeatCount: repeatCounts.get(key) ?? 0,
        };
      })
      .filter((option): option is FoodOption => option !== null);
    const personalized = options
      .filter((option) => option.favorite || option.repeatCount >= 2)
      .sort((left, right) => left.score - right.score)
      .slice(0, 3);
    const personalizedIds = new Set(personalized.map((option) => option.id));
    const general = options
      .filter((option) => !personalizedIds.has(option.id))
      .sort((left, right) => left.score - right.score)
      .slice(0, Math.max(0, 4 - personalized.length));
    return [...personalized, ...general];
  }, [allergies, customFoods, entries, favorites, mealBudget.calories, mealBudget.protein, mealBudget.carbs, mealBudget.fat]);

  const nextDefaultMeal = DEFAULT_MEAL_NAMES.find((name) => !selectedMealNames.includes(name));
  let nextMealName = nextDefaultMeal ?? tx('وجبة إضافية {0}', selectedMealNames.length + 1);
  if (!nextDefaultMeal) {
    let suffix = selectedMealNames.length + 1;
    while (selectedMealNames.includes(`وجبة إضافية ${suffix}`)) suffix += 1;
    nextMealName = tx('وجبة إضافية {0}', suffix);
  }
  const addMealSuggestion = (option: MealOption) => {
    addFoods(option.entries.map((entry) => ({ food: entry.food, grams: entry.grams })), nextMealName);
    setAddedOptionIds((current) => [...current, option.id]);
    setAddedMessage(tx('أُضيفت الوجبة باسم «{0}» إلى سجل {1}.', nextMealName, selectedDateLabel));
  };

  const addFoodSuggestion = (option: FoodOption) => {
    addFoods([{ food: option.food, grams: option.grams }], nextMealName);
    setAddedOptionIds((current) => [...current, `food:${option.id}`]);
    setAddedMessage(tx('أُضيف {0} بكمية {1} {2} إلى «{3}».', option.food.name, option.grams, foodAmountUnit(option.food), nextMealName));
  };

  const requestAiRecipe = async () => {
    if (!canGenerateRecipe) return;
    setRecipeProblem(null);
    try {
      const reply = await aiRecipeMutation.mutateAsync({
        data: {
          sessionConsent: true,
          language,
          remaining,
          ingredientPreference: [
            ingredientPreference.trim(),
            allergies.length ? `تجنب المكونات التي قد تحتوي على: ${allergies.map(allergyLabel).join('، ')}.` : '',
          ].filter(Boolean).join('\n') || undefined,
        },
      });
      if (reply.recipe.ingredients.some((ingredient) => foodMatchesAllergies(ingredient.name, allergies))) {
        setRecipeProblem({
          key: recipeRequestKey,
          message: tx('أوقفنا هذا الاقتراح لأن اسم أحد مكوناته يطابق فلتر الحساسية. راجع الملصق والتلوث العرضي أيضًا.'),
        });
        return;
      }
      setRecipeResult({ key: recipeRequestKey, reply });
    } catch (error) {
      setRecipeProblem({ key: recipeRequestKey, message: aiMealError(error) });
    }
  };

  const addAiRecipe = (recipe: AiRecipeReply['recipe']) => {
    const items = recipe.ingredients.map((ingredient) => ({
      grams: ingredient.grams,
      food: {
        id: `usda-fdc-${ingredient.foodId}`,
        name: ingredient.name,
        brand: 'USDA FoodData Central',
        calories: ingredient.calories,
        protein: ingredient.protein,
        carbs: ingredient.carbs,
        fat: ingredient.fat,
        fiber: ingredient.fiber ?? undefined,
        sugar: ingredient.sugar ?? undefined,
        sodium: ingredient.sodium ?? undefined,
        potassium: ingredient.potassium ?? undefined,
        serving: ingredient.portion,
        nutritionBasis: '100g' as const,
        nutritionComplete: true as const,
        nutritionIsApproximate: false,
        nutritionConfidence: 'high' as const,
        nutritionConfidenceReason: tx('قيم مرجعية ثابتة من USDA FoodData Central.'),
        source: 'USDA FoodData Central' as const,
        sourceId: ingredient.sourceId,
        sourceUrl: ingredient.sourceUrl,
      },
    }));
    addFoods(items, nextMealName, currentDate);
    setAddedMessage(tx('أُضيفت مكونات الوصفة إلى «{0}» في سجل {1}.', nextMealName, selectedDateLabel));
  };

  const requestLighterAlternative = async (meal: MealOption) => {
    if (!lighterConsent || aiRecipeImportMutation.isPending) return;
    setLighterError('');
    try {
      const recipeText = meal.entries
        .map((entry) => `${Math.round(entry.grams * 10) / 10} g ${entry.food.name}`)
        .join('\n')
        .slice(0, 5000);
      if (recipeText.length < 20) {
        setLighterError(tx('أضف تفاصيل أكثر عن مكونات الوجبة قبل طلب البديل.'));
        return;
      }
      const reply = await aiRecipeImportMutation.mutateAsync({
        data: {
          sessionConsent: true,
          language,
          recipeText,
          servings: 1,
          preferences: ['lighter', 'higher_protein'],
          freeRequest: language === 'en'
            ? 'Keep the same main flavor idea and make one practical lighter version.'
            : 'حافظ على الفكرة والطعم الأساسيين قدر الإمكان، واقترح نسخة أخف عملية واحدة.',
          allergies,
        },
      });
      if (reply.recipe.ingredients.some((ingredient) => foodMatchesAllergies(ingredient.name, allergies))) {
        setLighterError(tx('لم نعرض البديل لأن اسم أحد مكوناته يطابق فلتر الحساسية.'));
        return;
      }
      if (reply.recipe.totals.calories >= meal.totals.calories) {
        setLighterError(tx('لم نجد بديلًا أقل سعرات من الوجبة الحالية، لذلك أبقيناها كما هي.'));
        return;
      }
      setLighterResult({ mealId: meal.id, reply });
    } catch (error) {
      const status = importStatus(error);
      setLighterError(status === 401
        ? tx('سجّل الدخول لاستخدام اقتراح بديل أخف.')
        : status === 402
          ? tx('اقتراح بديل أخف بالذكاء الاصطناعي متاح للمشتركين.')
          : status === 400
            ? tx('لم تكفِ تفاصيل الوجبة لتحليلها. أبقيناها كما هي.')
          : status === 422
            ? tx('لم نجد بديلًا مناسبًا بمراجع غذائية موثوقة؛ أبقينا وجبتك كما هي.')
            : status === 429
              ? tx('هناك طلب ذكاء اصطناعي آخر قيد المعالجة. انتظر قليلًا ثم أعد المحاولة.')
              : tx('تعذر الاتصال. تحقق من الإنترنت ثم أعد المحاولة.'));
    }
  };

  const applyLighterAlternative = (meal: MealOption, reply: AiRecipeImportReply) => {
    const activeIds = new Set(entries.map((entry) => entry.id));
    if (meal.entries.some((entry) => !activeIds.has(entry.id))) {
      setLighterError(tx('تغيّر سجل الوجبة أثناء إعداد البديل. أعد فتح الاقتراح قبل الاستبدال.'));
      setLighterResult(null);
      return;
    }
    const replacementFoods = reply.recipe.ingredients.map((ingredient) => ({
      food: foodFromAiRecipeIngredient(ingredient),
      grams: ingredient.grams,
    }));
    addFoods(replacementFoods, meal.name, meal.date);
    meal.entries.forEach((entry) => removeEntry(entry.id));
    setLighterMeal(null);
    setLighterResult(null);
    setLighterConsent(false);
    setAddedMessage(tx('استُبدلت مكونات «{0}» بالبديل الذي اخترته.', mealLabel(meal.name)));
  };

  return (
    <Page keyboardAware>
      <View style={logicalStyle(styles.topBar)}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tx('رجوع')}
          onPress={() => router.back()}
          style={logicalStyle(styles.backButton)}
        >
          <Feather name="arrow-right" size={20} color={colors.foreground} />
        </Pressable>
        <View style={logicalStyle(styles.headingWrap)}>
          <Heading title={tx('نختار وجبتك الجاية ✨')} subtitle={tx('قارن وجباتك وخطط لما تبقّى من اليوم')} />
        </View>
      </View>
      <MotivationBanner topic="food" compact />

      <Card style={logicalStyle(styles.mealCountCard)}>
        <View style={logicalStyle(styles.mealCountInfo)}>
          <Text style={logicalStyle([styles.mealCountTitle, { color: colors.foreground }])}>{tx('كم وجبة تخطط لها اليوم؟')}</Text>
          <Text style={logicalStyle([styles.mealCountCaption, { color: colors.mutedForeground }])}>
            {tx('سجّلت ')}{selectedMealNames.length} {tx(' من ')}{mealCountGoal} {tx(' · متبقي ')}{remainingMeals}
          </Text>
        </View>
        <View style={logicalStyle(styles.stepper)}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tx('تقليل عدد الوجبات المستهدف')}
            onPress={() => setMealCountGoal(mealCountGoal - 1)}
            disabled={mealCountGoal <= 1}
            style={logicalStyle([styles.stepperButton, { backgroundColor: colors.secondary, opacity: mealCountGoal <= 1 ? 0.45 : 1 }])}
            testID="decrease-meal-goal"
          >
            <Feather name="minus" size={16} color={colors.secondaryForeground} />
          </Pressable>
          <Text style={logicalStyle([styles.mealCountNumber, { color: colors.foreground }])}>{mealCountGoal}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tx('زيادة عدد الوجبات المستهدف')}
            onPress={() => setMealCountGoal(mealCountGoal + 1)}
            disabled={mealCountGoal >= 8}
            style={logicalStyle([styles.stepperButton, { backgroundColor: colors.secondary, opacity: mealCountGoal >= 8 ? 0.45 : 1 }])}
            testID="increase-meal-goal"
          >
            <Feather name="plus" size={16} color={colors.secondaryForeground} />
          </Pressable>
        </View>
      </Card>

      <Card style={logicalStyle(styles.budgetCard)}>
        <View style={logicalStyle(styles.sectionHeading)}>
          <SmallTag label={remainingMeals > 0 ? tx('{0} وجبات متبقية', remainingMeals) : tx('وجبة إضافية اختيارية')} active />
          <View style={logicalStyle(styles.alignEnd)}>
            <SectionTitle>{tx('ميزانية الوجبة القادمة')}</SectionTitle>
            <Text style={logicalStyle([styles.sectionCaption, { color: colors.mutedForeground }])}>
              {remainingMeals > 0
                ? tx('تقسيم المتبقي على {0} وجبات', remainingMeals)
                : tx('تقسيم المتبقي على وجبة إضافية واحدة')}
            </Text>
          </View>
        </View>
        <MacroNumbers totals={mealBudget} />
        {Object.values(overGoals).some((value) => value > 0) ? (
          <Text style={logicalStyle([styles.overGoalNote, { color: colors.destructive }])}>
            {tx('تجاوزت بعض أهداف هذا اليوم. الاقتراحات تعرض المتبقي كصفر بدل اقتراح المزيد منها.')}</Text>
        ) : null}
        {noRemainingMacros ? (
          <Text style={logicalStyle([styles.sectionCaption, { color: colors.mutedForeground }])}>
            {tx('وصلت إلى أهدافك المسجلة لهذا اليوم؛ المقارنات أدناه للرجوع فقط.')}</Text>
        ) : null}
      </Card>

      <View style={logicalStyle(styles.section)}>
        <View style={logicalStyle(styles.sectionTitleRow)}>
          <Text style={logicalStyle([styles.sectionCaption, { color: colors.mutedForeground }])}>
            {tx('وصفة جديدة لا تعتمد على سجل وجباتك')}</Text>
          <SectionTitle>{tx('وش تاكل بعد؟')}</SectionTitle>
        </View>
        <Card style={logicalStyle(styles.aiCard)}>
          <View style={logicalStyle(styles.aiHeader)}>
            <View style={logicalStyle([styles.aiIcon, { backgroundColor: colors.accent }])}>
              <Feather name="zap" size={18} color={colors.accentForeground} />
            </View>
            <View style={logicalStyle(styles.aiHeaderCopy)}>
              <Text style={logicalStyle([styles.mealTitle, { color: colors.foreground }])}>
                {tx('ابتكر وجبة تناسب يومك ✨')}</Text>
              <Text style={logicalStyle([styles.sectionCaption, { color: colors.mutedForeground }])}>
                {tx('وصفة جديدة من الذكاء الاصطناعي ضمن السعرات والماكروز المتبقية.')}</Text>
            </View>
          </View>
          <MacroNumbers totals={remaining} compact />
          <Field
            label={tx('مكوّن تفضله (اختياري)')}
            placeholder={tx('مثال: بيض أو بيض مع طماطم')}
            value={ingredientPreference}
            onChangeText={setIngredientPreference}
            maxLength={120}
            returnKeyType="done"
            testID="ai-recipe-ingredient-preference"
          />
          <Text style={logicalStyle([styles.aiDescription, { color: colors.mutedForeground }])}>
            {tx('لا نستخدم أطعمتك السابقة. تُحسب القيم من مراجع USDA للأطعمة، والوصفة نفسها ينشئها الذكاء الاصطناعي.')}</Text>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: recipeConsent }}
            accessibilityLabel={tx('أسمح بإعداد الاقتراح من هدفي اليومي ومكوّني المفضل')}
            onPress={() => setRecipeConsent((current) => !current)}
            style={logicalStyle(styles.aiConsentRow)}
            testID="ai-recipe-consent"
          >
            <View style={logicalStyle([
              styles.aiConsentBox,
              { borderColor: recipeConsent ? colors.primary : colors.border, backgroundColor: recipeConsent ? colors.primary : 'transparent' },
            ])}>
              {recipeConsent ? <Feather name="check" size={14} color={colors.primaryForeground} /> : null}
            </View>
            <Text style={logicalStyle([styles.aiConsentText, { color: colors.foreground }])}>
              {tx('يستخدم هذا الاقتراح هدفك اليومي والمكوّن المفضل عبر OpenAI من خلال Replit. لا يُرسل سجل وجباتك، وقد يستخدم ذلك رصيد AI.')}</Text>
          </Pressable>
          <ActionButton
            title={recipeRequestPending ? tx('جارٍ إعداد الوصفة') : tx('اقترح وصفة بالذكاء الاصطناعي')}
            onPress={requestAiRecipe}
            disabled={!canGenerateRecipe}
            icon={recipeRequestPending
              ? <ActivityIndicator size="small" color={colors.primaryForeground} />
              : <Feather name="zap" size={16} color={colors.primaryForeground} />}
            testID="request-ai-recipe"
          />
          {currentRecipeProblem ? (
            <Text accessibilityRole="alert" style={logicalStyle([styles.aiError, { color: colors.destructive }])}>
              {currentRecipeProblem}</Text>
          ) : null}
          {suggestedRecipe ? (
            <View style={logicalStyle([styles.aiSuggestion, { backgroundColor: colors.card, borderColor: colors.primary }])}>
              <View style={logicalStyle(styles.aiSuggestionHeader)}>
                <SmallTag label={tx('وصفة مولّدة بالذكاء الاصطناعي')} active />
                <Text style={logicalStyle([styles.mealTitle, { color: colors.foreground, flex: 1 }])}>
                  {suggestedRecipe.title}</Text>
              </View>
              <Text style={logicalStyle([styles.aiReason, { color: colors.mutedForeground }])}>
                {suggestedRecipe.summary}</Text>
              <View style={logicalStyle([styles.recipeCalories, { backgroundColor: colors.secondary, borderColor: colors.border }])}>
                <View style={logicalStyle(styles.recipeCaloriesCopy)}>
                  <Text style={logicalStyle([styles.recipeCaloriesLabel, { color: colors.secondaryForeground }])}>
                    {tx('السعرات في الوصفة')}</Text>
                  <Text style={logicalStyle([styles.recipeCaloriesNote, { color: colors.mutedForeground }])}>
                    {tx('حصة واحدة')}</Text>
                </View>
                <Text style={logicalStyle([styles.recipeCaloriesValue, { color: colors.primary }])}>
                  {Math.round(suggestedRecipe.totals.calories)} <Text style={logicalStyle([styles.recipeCaloriesUnit, { color: colors.secondaryForeground }])}>{tx('سعرة')}</Text>
                </Text>
              </View>
              <Text style={logicalStyle([styles.recipeSubheading, { color: colors.foreground }])}>
                {tx('المكونات · حصة واحدة')}</Text>
              {suggestedRecipe.ingredients.map((ingredient) => (
                <View key={ingredient.foodId} style={logicalStyle([styles.recipeIngredient, { borderBottomColor: colors.border }])}>
                  <View style={logicalStyle([styles.recipeAmountBadge, { backgroundColor: colors.secondary }])}>
                    <Text style={logicalStyle([styles.recipeIngredientAmount, { color: colors.secondaryForeground }])}>
                      {amount(ingredient.grams)} {tx('غ')}</Text>
                  </View>
                  <View style={logicalStyle(styles.recipeIngredientCopy)}>
                    <Text style={logicalStyle([styles.recipeIngredientName, { color: colors.foreground }])}>
                      {ingredient.name}</Text>
                    {ingredient.preparation ? (
                      <Text style={logicalStyle([styles.sectionCaption, { color: colors.mutedForeground }])}>
                        {ingredient.preparation}</Text>
                    ) : null}
                  </View>
                </View>
              ))}
              <Text style={logicalStyle([styles.recipeSubheading, { color: colors.foreground }])}>
                {tx('طريقة التحضير')}</Text>
              {suggestedRecipe.steps.map((step, index) => (
                <View key={`${index}-${step}`} style={logicalStyle(styles.recipeStep)}>
                  <View style={logicalStyle([styles.recipeStepMarker, { backgroundColor: colors.accent }])}>
                    <Text style={logicalStyle([styles.recipeStepNumber, { color: colors.accentForeground }])}>{index + 1}</Text>
                  </View>
                  <Text style={logicalStyle([styles.recipeStepText, { color: colors.foreground }])}>{step}</Text>
                </View>
              ))}
              <MacroNumbers totals={suggestedRecipe.totals} target={remaining} compact hideCalories />
              <View style={logicalStyle([styles.recipeSourceNote, { backgroundColor: colors.background, borderColor: colors.border }])}>
                <Feather name="database" size={14} color={colors.primary} />
                <Text style={logicalStyle([styles.aiNotice, { color: colors.mutedForeground }])}>
                  {tx('القيم الغذائية للمكونات من USDA FoodData Central.')} {suggestedRecipe.safetyNote}</Text>
              </View>
              <ActionButton
                title={tx('أضف مكونات الوصفة إلى {0}', nextMealName)}
                onPress={() => addAiRecipe(suggestedRecipe)}
                disabled={noRemainingMacros}
                secondary
                icon={<Feather name="plus" size={16} color={colors.secondaryForeground} />}
                testID="add-ai-recipe-to-diary"
              />
            </View>
          ) : null}
        </Card>
      </View>

      {selectedDateMealGroups.length > 0 ? (
        <View style={logicalStyle(styles.section)}>
          <View style={logicalStyle(styles.sectionTitleRow)}>
            <Text style={logicalStyle([styles.sectionCaption, { color: colors.mutedForeground }])}>{tx('مقارنة كل وجبة بميزانية الوجبة القادمة')}</Text>
            <SectionTitle>{tx('وجبات اليوم المحدد')}</SectionTitle>
          </View>
          {selectedDateMealGroups.map((meal) => (
            <Card key={meal.id} style={logicalStyle(styles.mealOptionCard)}>
              <View style={logicalStyle(styles.mealOptionHeader)}>
                <Text style={logicalStyle([styles.mealCalories, { color: colors.foreground }])}>{Math.round(meal.totals.calories)} {tx(' سعرة')}</Text>
                <View style={logicalStyle(styles.mealOptionName)}>
                  <Text style={logicalStyle([styles.mealTitle, { color: colors.foreground }])}>{mealLabel(meal.name)}</Text>
                  <Text style={logicalStyle([styles.sectionCaption, { color: colors.mutedForeground }])}>
                    {meal.entries.length} {tx(' أصناف · ')}{qualityLabel(meal.quality)}
                  </Text>
                </View>
              </View>
              <MacroNumbers totals={meal.totals} target={mealBudget} compact />
              {meal.quality !== 'low' ? (
                <ActionButton
                  title={lighterMeal?.id === meal.id ? tx('إغلاق اقتراح البديل') : tx('اقترح بديلًا أخف')}
                  onPress={() => {
                    if (lighterMeal?.id === meal.id) {
                      setLighterMeal(null);
                      setLighterResult(null);
                      setLighterError('');
                      setLighterConsent(false);
                    } else {
                      setLighterMeal(meal);
                      setLighterResult(null);
                      setLighterError('');
                      setLighterConsent(false);
                    }
                  }}
                  secondary
                  icon={<Feather name="shuffle" size={16} color={colors.secondaryForeground} />}
                  testID={`open-lighter-alternative-${meal.id}`}
                />
              ) : (
                <Text style={logicalStyle([styles.cautionText, { color: colors.mutedForeground }])}>
                  {tx('لم نعرض بديلًا لأن بيانات الماكروز غير مكتملة أو منخفضة الثقة.')}
                </Text>
              )}
              {lighterMeal?.id === meal.id ? (
                <View style={logicalStyle({ gap: 10 })}>
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: lighterConsent }}
                    onPress={() => setLighterConsent((value) => !value)}
                    testID={`lighter-alternative-consent-${meal.id}`}
                    style={logicalStyle({ flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 8 })}
                  >
                    <Feather name={lighterConsent ? 'check-square' : 'square'} size={19} color={colors.primary} />
                    <Text style={logicalStyle([styles.cautionText, { color: colors.mutedForeground, flex: 1 }])}>
                      {tx('أوافق على إرسال أسماء أطعمة هذه الوجبة وكمياتها وفلتر الحساسية إلى الذكاء الاصطناعي لهذه الجلسة فقط.')}
                    </Text>
                  </Pressable>
                  <ActionButton
                    title={aiRecipeImportMutation.isPending ? tx('جارٍ إعداد بديل واحد…') : tx('اعرض بديلًا واحدًا للمراجعة')}
                    onPress={() => requestLighterAlternative(meal)}
                    disabled={!lighterConsent || aiRecipeImportMutation.isPending}
                    testID={`request-lighter-alternative-${meal.id}`}
                  />
                  {lighterError ? (
                    <Text accessibilityLiveRegion="polite" style={logicalStyle([styles.aiError, { color: colors.destructive }])}>
                      {lighterError}
                    </Text>
                  ) : null}
                </View>
              ) : null}
              {lighterResult?.mealId === meal.id ? (
                <View style={logicalStyle({ gap: 9, padding: 12, borderWidth: 1, borderColor: colors.accent, borderRadius: 14, backgroundColor: colors.card })}>
                  <Text style={logicalStyle([styles.mealTitle, { color: colors.foreground }])}>{tx('قارن قبل الاعتماد')}</Text>
                  <Text style={logicalStyle([styles.cautionText, { color: colors.mutedForeground }])}>
                    {tx('الوجبة الحالية: ')}{Math.round(meal.totals.calories)} {tx(' سعرة · بروتين ')}{Math.round(meal.totals.protein * 10) / 10} {tx('غ')}
                  </Text>
                  <Text style={logicalStyle([styles.cautionText, { color: colors.mutedForeground }])}>
                    {tx('البديل التقديري: ')}{lighterResult.reply.recipe.totals.calories} {tx(' سعرة · بروتين ')}{lighterResult.reply.recipe.totals.protein} {tx('غ')}
                  </Text>
                  <Text style={logicalStyle([styles.cautionText, { color: colors.protein, fontWeight: '800' }])}>
                    {tx('الفرق التقديري (الحالي − البديل): {0} سعرة · البروتين: {1} غ.', Math.round(meal.totals.calories - lighterResult.reply.recipe.totals.calories), Math.round((meal.totals.protein - lighterResult.reply.recipe.totals.protein) * 10) / 10)}
                  </Text>
                  <Text style={logicalStyle([styles.cautionText, { color: colors.mutedForeground }])}>
                    {lighterResult.reply.recipe.changes.join(' · ')}
                  </Text>
                  <Text style={logicalStyle([styles.foodNames, { color: colors.foreground }])}>
                    {lighterResult.reply.recipe.ingredients.map((ingredient) => `${ingredient.name} · ${ingredient.grams} ${tx('غ')}`).join('، ')}
                  </Text>
                  <Text style={logicalStyle([styles.cautionText, { color: colors.foreground }])}>
                    {lighterResult.reply.recipe.steps.join(' ')}
                  </Text>
                  <Text style={logicalStyle([styles.cautionText, { color: colors.mutedForeground }])}>
                    {lighterResult.reply.recipe.safetyNote}
                  </Text>
                  <ActionButton
                    title={tx('استبدل مكونات هذه الوجبة')}
                    onPress={() => applyLighterAlternative(meal, lighterResult.reply)}
                    testID={`apply-lighter-alternative-${meal.id}`}
                  />
                </View>
              ) : null}
            </Card>
          ))}
        </View>
      ) : null}

      <View style={logicalStyle(styles.section)}>
        <View style={logicalStyle(styles.sectionTitleRow)}>
          <Text style={logicalStyle([styles.sectionCaption, { color: colors.mutedForeground }])}>{tx('وجبات فعلية من آخر 30 يومًا')}</Text>
          <SectionTitle>{tx('وجبات سابقة للمقارنة')}</SectionTitle>
        </View>
        {allergies.length ? (
          <Text style={logicalStyle([styles.cautionText, { color: colors.mutedForeground }])}>
            {tx('استبعدنا أسماء الوجبات التي تطابق فلاتر الحساسية. راجع مكونات كل منتج وملصقه بنفسك.')}
          </Text>
        ) : null}
        {mealSuggestions.length > 0 ? mealSuggestions.map((meal, index) => {
          const alreadyAdded = addedOptionIds.includes(meal.id);
          return (
            <Card key={meal.id} style={logicalStyle(styles.suggestionCard)}>
              <View style={logicalStyle(styles.suggestionHeader)}>
                <View style={logicalStyle([styles.rankBadge, { backgroundColor: colors.accent }])}>
                  <Text style={logicalStyle([styles.rankText, { color: colors.accentForeground }])}>{index + 1}</Text>
                </View>
                <View style={logicalStyle(styles.suggestionInfo)}>
                  <Text style={logicalStyle([styles.mealTitle, { color: colors.foreground }])}>{mealLabel(meal.name)}</Text>
                  <Text style={logicalStyle([styles.sectionCaption, { color: colors.mutedForeground }])}>
                    {meal.date === currentDate ? tx('من سجل اليوم المحدد') : tx('سجل {0}', formatDate(meal.date))}
                    {' · '}
                    {meal.entries.length} {tx(' أصناف')}</Text>
                </View>
                <QualityPill quality={meal.quality} />
              </View>
              <Text style={logicalStyle([styles.foodNames, { color: colors.mutedForeground }])} numberOfLines={2}>
                {meal.entries.map((entry) => entry.food.name).join(' · ')}
              </Text>
              <MacroNumbers totals={meal.totals} target={mealBudget} compact />
              <Text style={logicalStyle([styles.fitCaption, { color: meal.score <= 0.55 ? colors.protein : colors.mutedForeground }])}>
                {meal.score <= 0.55 ? tx('قريبة من مستهدف الوجبة') : tx('قارن الكميات مع المتبقي قبل الإضافة')}
              </Text>
              <ActionButton
                title={noRemainingMacros ? tx('اكتملت أهداف هذا اليوم') : alreadyAdded ? tx('أُضيفت كما سُجلت') : tx('أضفها كما سُجلت إلى {0}', nextMealName)}
                onPress={() => addMealSuggestion(meal)}
                disabled={alreadyAdded || noRemainingMacros}
                secondary
                icon={<Feather name={alreadyAdded ? 'check' : 'plus'} size={16} color={colors.secondaryForeground} />}
                testID={`add-meal-suggestion-${index + 1}`}
              />
            </Card>
          );
        }) : (
          <Card style={logicalStyle(styles.emptyCard)}>
            <Feather name="archive" size={22} color={colors.mutedForeground} />
            <Text style={logicalStyle([styles.emptyTitle, { color: colors.foreground }])}>
              {excludedLowConfidenceMeals > 0 ? tx('ما فيه اقتراح موثوق كفاية') : tx('لا توجد وجبات سابقة للمقارنة')}
            </Text>
            <Text style={logicalStyle([styles.emptyText, { color: colors.mutedForeground }])}>
              {excludedLowConfidenceMeals > 0
                ? tx('استبعدنا الوجبات التي تحمل تحذيرًا في بيانات الماكروز. راجع المنتجات أو سجّل وجبة ببيانات مكتملة.')
                : tx('سنقترح وجبات من سجلك الحقيقي، بدل اختراع أرقام أو وصفات. أضف وجبة لهذا التاريخ لتبدأ المقارنة.')}
            </Text>
            <ActionButton
              title={tx('أضف أصنافًا من المكتبة')}
              onPress={() => router.push('/(tabs)/search')}
              icon={<Feather name="search" size={16} color={colors.primaryForeground} />}
              testID="add-food-for-suggestions"
            />
          </Card>
        )}
        {excludedLowConfidenceMeals > 0 ? (
          <Text style={logicalStyle([styles.cautionText, { color: colors.mutedForeground }])}>
            {tx('لم نضع ')}{excludedLowConfidenceMeals} {tx(' وجبات في الاقتراحات بسبب تحذيرات على بيانات الماكروز؛ ما زالت ظاهرة عند مقارنة سجل هذا اليوم.')}</Text>
        ) : null}
      </View>

      <View style={logicalStyle(styles.section)}>
        <View style={logicalStyle(styles.sectionTitleRow)}>
          <Text style={logicalStyle([styles.sectionCaption, { color: colors.mutedForeground }])}>{tx('المفضلة والمتكررة أولًا')}</Text>
          <SectionTitle>{tx('أطعمة من مكتبتك قد تناسب المتبقي')}</SectionTitle>
        </View>
        {allergies.length ? (
          <Text style={logicalStyle([styles.cautionText, { color: colors.mutedForeground }])}>
            {tx('استبعدنا أسماء الأطعمة المطابقة فقط؛ لا يضمن ذلك خلوها من مسببات الحساسية أو التلوث العرضي.')}
          </Text>
        ) : null}
        {foodSuggestions.length > 0 ? foodSuggestions.map((option, index) => {
          const optionKey = `food:${option.id}`;
          const alreadyAdded = addedOptionIds.includes(optionKey);
          return (
            <Card key={option.id} style={logicalStyle(styles.foodOptionCard)}>
              <View style={logicalStyle(styles.suggestionHeader)}>
                <View style={logicalStyle(styles.suggestionInfo)}>
                  <Text style={logicalStyle([styles.mealTitle, { color: colors.foreground }])} numberOfLines={2}>{option.food.name}</Text>
                  <Text style={logicalStyle([styles.sectionCaption, { color: colors.mutedForeground }])}>
                    {tx('كمية مقترحة ')}{option.grams} {foodAmountUnit(option.food)} · {qualityLabel(option.quality)}
                    {option.favorite ? ` · ${tx('من المفضلة')}` : option.repeatCount >= 2 ? ` · ${tx('يتكرر في سجلك')}` : ''}
                  </Text>
                </View>
                <View style={logicalStyle([styles.rankBadge, { backgroundColor: colors.secondary }])}>
                  <Text style={logicalStyle([styles.rankText, { color: colors.secondaryForeground }])}>{index + 1}</Text>
                </View>
              </View>
              <MacroNumbers totals={option.totals} target={mealBudget} compact />
              <ActionButton
                title={noRemainingMacros ? tx('اكتملت أهداف هذا اليوم') : alreadyAdded ? tx('أُضيف إلى {0}', nextMealName) : tx('أضف إلى {0}', nextMealName)}
                onPress={() => addFoodSuggestion(option)}
                disabled={alreadyAdded || noRemainingMacros}
                secondary
                icon={<Feather name={alreadyAdded ? 'check' : 'plus'} size={16} color={colors.secondaryForeground} />}
                testID={`add-food-suggestion-${index + 1}`}
              />
            </Card>
          );
        }) : (
          <Card style={logicalStyle(styles.emptyCard)}>
            <Text style={logicalStyle([styles.emptyText, { color: colors.mutedForeground }])}>
              {mealBudget.calories <= 0
                ? tx('لا توجد سعرات متبقية لاقتراح كمية مناسبة.')
                : tx('لا توجد كمية مناسبة من الأطعمة المسجلة ضمن السعرات المتبقية.')}</Text>
            {mealBudget.calories > 0 ? (
              <ActionButton
                title={tx('افتح مكتبة المنتجات')}
                onPress={() => router.push('/(tabs)/search')}
                secondary
                icon={<Feather name="search" size={16} color={colors.secondaryForeground} />}
              />
            ) : null}
          </Card>
        )}
      </View>

      {addedMessage ? (
        <Text accessibilityLiveRegion="polite" style={logicalStyle([styles.addedMessage, { color: colors.protein }])}>
          {addedMessage}
        </Text>
      ) : null}
      <Text style={logicalStyle([styles.footerNote, { color: colors.mutedForeground }])}>
        {tx('الوصفة الرئيسية ينشئها الذكاء الاصطناعي ولا تعتمد على سجل وجباتك. راجع المكونات والكميات قبل الإضافة؛ هذه ليست خطة طبية.')}</Text>
    </Page>
  );
}

function QualityPill({ quality }: { quality: NutritionQuality }) {
  useUiLanguage();
  const colors = useColors();
  const dotColor = quality === 'high'
    ? colors.protein
    : quality === 'low'
      ? colors.mutedForeground
      : colors.carbs;
  return (
    <View style={logicalStyle(styles.qualityPill)}>
      <View style={logicalStyle([styles.qualityDot, { backgroundColor: dotColor }])} />
      <Text style={logicalStyle([styles.qualityText, { color: colors.mutedForeground }])}>{qualityLabel(quality)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 10 },
  backButton: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  headingWrap: { flex: 1 },
  mealCountCard: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  mealCountInfo: { flex: 1, alignItems: 'flex-end', gap: 5 },
  mealCountTitle: { fontSize: 14, fontWeight: '800', textAlign: 'right' },
  mealCountCaption: { fontSize: 11, textAlign: 'right' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepperButton: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  mealCountNumber: { minWidth: 18, fontSize: 18, fontWeight: '800', textAlign: 'center' },
  budgetCard: { gap: 14 },
  sectionHeading: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  alignEnd: { flex: 1, alignItems: 'flex-end', gap: 4 },
  sectionCaption: { fontSize: 11, lineHeight: 17, textAlign: 'right' },
  macroNumbers: { flexDirection: 'row-reverse', gap: 7 },
  metricCell: { flex: 1, alignItems: 'flex-end', gap: 4, paddingVertical: 5 },
  metricCellCompact: { paddingVertical: 2 },
  metricDot: { width: 6, height: 6, borderRadius: 3 },
  metricValue: { fontSize: 13, fontWeight: '800', textAlign: 'right', writingDirection: 'ltr' },
  metricValueCompact: { fontSize: 11 },
  metricLabel: { fontSize: 10, textAlign: 'right' },
  overGoalNote: { fontSize: 11, lineHeight: 17, textAlign: 'right' },
  section: { gap: 10 },
  sectionTitleRow: { flexDirection: 'row-reverse', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 },
  aiCard: { gap: 14 },
  aiHeader: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  aiIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  aiHeaderCopy: { flex: 1, alignItems: 'flex-end', gap: 4 },
  aiDescription: { fontSize: 11, lineHeight: 18, textAlign: 'right' },
  aiConsentRow: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 9 },
  aiConsentBox: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  aiConsentText: { flex: 1, fontSize: 11, lineHeight: 18, textAlign: 'right' },
  aiNotice: { fontSize: 10, lineHeight: 16, textAlign: 'right' },
  aiError: { fontSize: 11, lineHeight: 18, fontWeight: '700', textAlign: 'right' },
  aiSuggestion: { gap: 12, padding: 14, borderRadius: 20, borderWidth: 1 },
  aiSuggestionHeader: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  aiReason: { fontSize: 12, lineHeight: 20, textAlign: 'right' },
  recipeCalories: { minHeight: 74, borderRadius: 17, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 11, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' },
  recipeCaloriesCopy: { alignItems: 'flex-end', gap: 4 },
  recipeCaloriesLabel: { fontSize: 12, fontWeight: '800', textAlign: 'right' },
  recipeCaloriesNote: { fontSize: 10, textAlign: 'right' },
  recipeCaloriesValue: { fontSize: 28, lineHeight: 34, fontWeight: '900', fontVariant: ['tabular-nums'], writingDirection: 'ltr' },
  recipeCaloriesUnit: { fontSize: 11, fontWeight: '700' },
  recipeSubheading: { fontSize: 13, fontWeight: '800', textAlign: 'right', marginTop: 3 },
  recipeIngredient: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth },
  recipeAmountBadge: { minWidth: 62, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 10, alignItems: 'center' },
  recipeIngredientCopy: { flex: 1, alignItems: 'flex-end', gap: 2 },
  recipeIngredientName: { fontSize: 13, fontWeight: '700', textAlign: 'right' },
  recipeIngredientAmount: { fontSize: 12, fontWeight: '800', minWidth: 56, textAlign: 'left', writingDirection: 'ltr' },
  recipeStep: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 9, paddingVertical: 3 },
  recipeStepMarker: { width: 24, height: 24, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  recipeStepNumber: { fontSize: 11, fontWeight: '800', textAlign: 'center' },
  recipeStepText: { flex: 1, fontSize: 12, lineHeight: 20, textAlign: 'right', paddingTop: 2 },
  recipeSourceNote: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 8, padding: 10, borderRadius: 12, borderWidth: 1 },
  mealOptionCard: { gap: 12 },
  mealOptionHeader: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  mealOptionName: { flex: 1, alignItems: 'flex-end', gap: 3 },
  mealCalories: { fontSize: 13, fontWeight: '800' },
  mealTitle: { fontSize: 14, fontWeight: '800', textAlign: 'right' },
  suggestionCard: { gap: 11 },
  suggestionHeader: { flexDirection: 'row-reverse', alignItems: 'center', gap: 9 },
  rankBadge: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  rankText: { fontSize: 12, fontWeight: '800' },
  suggestionInfo: { flex: 1, alignItems: 'flex-end', gap: 3 },
  qualityPill: { flexDirection: 'row-reverse', alignItems: 'center', gap: 5, maxWidth: 112 },
  qualityDot: { width: 7, height: 7, borderRadius: 4 },
  qualityText: { fontSize: 9, textAlign: 'right' },
  foodNames: { fontSize: 11, lineHeight: 18, textAlign: 'right' },
  fitCaption: { fontSize: 10, fontWeight: '700', textAlign: 'right' },
  foodOptionCard: { gap: 11 },
  emptyCard: { alignItems: 'center', gap: 10 },
  emptyTitle: { fontSize: 14, fontWeight: '800', textAlign: 'center' },
  emptyText: { fontSize: 12, lineHeight: 19, textAlign: 'center' },
  cautionText: { fontSize: 11, lineHeight: 18, textAlign: 'right' },
  addedMessage: { fontSize: 12, fontWeight: '800', textAlign: 'right' },
  footerNote: { fontSize: 10, lineHeight: 16, textAlign: 'right' },
});
