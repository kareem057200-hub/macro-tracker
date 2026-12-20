'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import { Feather } from '@/components/SafeFeather';
import * as Haptics from 'expo-haptics';
import { useImportAndAdaptAiRecipe, type AiRecipeImportReply, type AiRecipeImportInputPreferencesItem } from '@workspace/api-client-react';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { ActionButton, Card, Page } from '@/components/MacroUI';
import { RecipeCard } from '@/components/recipes/RecipeCard';
import { RecipeEditor } from '@/components/recipes/RecipeEditor';
import { RecipeSharing } from '@/components/recipes/RecipeSharing';
import { NutritionRow } from '@/components/recipes/shared';
import { MAX_AMOUNT, MAX_PORTIONS, emptyForm, newId, styles, type AddPanel, type Form } from '@/components/recipes/shared';
import { useMacro, type DiaryEntry } from '@/context/MacroContext';
import { useColors } from '@/hooks/useColors';
import { foodFromAiRecipeIngredient } from '@/lib/ai-recipe-to-food';
import { isRecipeFood, recipePortionGrams, type RecipeFood } from '@/lib/recipes';
import { parseDecimalInRange } from '@/lib/number-input';
import type { FoodProduct } from '@/lib/foods';

type Pending = { kind: 'new' } | { kind: 'edit'; recipe: RecipeFood };

const formFromRecipe = (recipe: RecipeFood): Form => ({
  editingId: recipe.id,
  name: recipe.name,
  notes: recipe.recipe.notes,
  servingsText: String(recipe.recipe.servings),
  yieldText: String(recipe.recipe.yieldGrams),
  ingredients: recipe.recipe.ingredients.map((i) => ({ id: i.id, food: i.food, amountText: String(i.amount) })),
});

const importedRecipeForm = (reply: AiRecipeImportReply): Form => {
  const recipe = reply.recipe;
  return {
    editingId: null,
    name: recipe.title,
    notes: [recipe.summary, ...recipe.steps.map((step, index) => `${index + 1}. ${step}`)].join('\n\n'),
    servingsText: String(recipe.servings),
    // Cooking yield is not inferred from raw ingredient weights; the user enters it.
    yieldText: '',
    ingredients: recipe.ingredients.map((ingredient) => ({
      id: newId('imported-ing'),
      amountText: String(ingredient.grams),
      food: foodFromAiRecipeIngredient(ingredient),
    })),
  };
};

function formFromDiaryMeal(items: DiaryEntry[], date: string, meal: string): Form {
  return {
    editingId: null,
    name: tx('وصفة {0} · {1}', meal, date),
    notes: '',
    servingsText: '1',
    yieldText: '',
    ingredients: items.map((entry) => {
      const scale = 100 / entry.grams;
      const { recipe: _recipe, ...sourceFood } = entry.food;
      const food: FoodProduct = {
        ...sourceFood,
        calories: Math.round(entry.calories * scale * 100) / 100,
        protein: Math.round(entry.protein * scale * 100) / 100,
        carbs: Math.round(entry.carbs * scale * 100) / 100,
        fat: Math.round(entry.fat * scale * 100) / 100,
      };
      for (const key of ['fiber', 'sugar', 'sodium', 'potassium'] as const) {
        const value = entry[key];
        if (typeof value === 'number' && Number.isFinite(value)) {
          food[key] = Math.round(value * scale * 100) / 100;
        } else {
          delete food[key];
        }
      }
      return { id: newId('ing'), food, amountText: String(entry.grams) };
    }),
  };
}

export default function RecipesScreen() {
  const language = useUiLanguage();
  const colors = useColors();
  const { customFoods, productLibrary, entries, saveRecipe, deleteRecipe, addFood, selectedDiaryDate, setSelectedDiaryDate, personalProfile } = useMacro();
  const { fromDate: requestedDate, fromMeal: requestedMeal } = useLocalSearchParams<{ fromDate?: string; fromMeal?: string }>();
  const fromDate = Array.isArray(requestedDate) ? requestedDate[0] : requestedDate;
  const fromMeal = Array.isArray(requestedMeal) ? requestedMeal[0] : requestedMeal;

  const recipes = useMemo(() => customFoods.filter(isRecipeFood) as RecipeFood[], [customFoods]);
  const [mode, setMode] = useState<'list' | 'edit'>('list');
  const [query, setQuery] = useState('');
  const [form, setForm] = useState<Form>(emptyForm);
  const [dirty, setDirty] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [addPanel, setAddPanel] = useState<AddPanel | null>(null);
  const [addError, setAddError] = useState('');
  const [toast, setToast] = useState('');
  const [sourceMealNotice, setSourceMealNotice] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importServings, setImportServings] = useState('2');
  const [importFreeRequest, setImportFreeRequest] = useState('');
  const [importPreferences, setImportPreferences] = useState<AiRecipeImportInputPreferencesItem[]>([]);
  const [importConsent, setImportConsent] = useState(false);
  const [importError, setImportError] = useState('');
  const [importPreview, setImportPreview] = useState<AiRecipeImportReply | null>(null);
  const importMutation = useImportAndAdaptAiRecipe({ mutation: { gcTime: 0 } });
  const addingRef = useRef(false);
  const handledSourceRef = useRef('');
  // Stays locked after a successful save until the user explicitly opens a new/existing form.
  const savedRef = useRef(false);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  // Safe account change: drop panels pointing at recipes no longer owned.
  useEffect(() => {
    if (addPanel && !recipes.some((r) => r.id === addPanel.recipeId)) { setAddPanel(null); addingRef.current = false; }
    if (confirmDelete && !recipes.some((r) => r.id === confirmDelete)) setConfirmDelete(null);
    if (form.editingId && !savedRef.current && !recipes.some((r) => r.id === form.editingId)) setForm((f) => ({ ...f, editingId: null }));
  }, [recipes, addPanel, confirmDelete, form.editingId]);

  const filtered = useMemo(() => {
    const n = query.trim().toLocaleLowerCase();
    return n ? recipes.filter((r) => `${r.name} ${r.recipe.notes}`.toLocaleLowerCase().includes(n)) : recipes;
  }, [recipes, query]);

  const openForm = (next: Form | null) => {
    savedRef.current = false;
    if (next) { setForm(next); setDirty(false); }
    setSubmitted(false);
    setPending(null);
    setConfirmDelete(null);
    setAddPanel(null);
    setMode('edit');
  };
  useEffect(() => {
    if (!fromDate || !/^\d{4}-\d{2}-\d{2}$/.test(fromDate) || !fromMeal) return;
    const sourceKey = `${fromDate}:${fromMeal}`;
    if (handledSourceRef.current === sourceKey) return;
    const sourceEntries = entries.filter((entry) => entry.date === fromDate && entry.meal === fromMeal);
    if (sourceEntries.length === 0) return;
    handledSourceRef.current = sourceKey;
    setSelectedDiaryDate(fromDate);
    openForm(formFromDiaryMeal(sourceEntries, fromDate, fromMeal));
    setSourceMealNotice(true);
  }, [fromDate, fromMeal, entries]);
  const startNew = () => {
    setImportPreview(null);
    setSourceMealNotice(false);
    if (dirty && form.editingId) { setPending({ kind: 'new' }); return; }
    openForm(dirty ? null : emptyForm());
  };
  const startEdit = (recipe: RecipeFood) => {
    setImportPreview(null);
    setSourceMealNotice(false);
    if (dirty && form.editingId === recipe.id) { openForm(null); return; }
    if (dirty) { setPending({ kind: 'edit', recipe }); return; }
    openForm(formFromRecipe(recipe));
  };
  const confirmSwitch = () => {
    if (!pending) return;
    openForm(pending.kind === 'new' ? emptyForm() : formFromRecipe(pending.recipe));
  };
  const discard = () => { setForm(emptyForm()); setDirty(false); setSubmitted(false); setPending(null); setMode('list'); setSourceMealNotice(false); setImportPreview(null); };

  const openAdd = (recipe: RecipeFood) => {
    addingRef.current = false;
    setAddError('');
    setConfirmDelete(null);
    setAddPanel({ recipeId: recipe.id, date: selectedDiaryDate, meal: 'الغداء', mode: 'servings', amountText: '1' });
  };

  const commitAdd = (recipe: RecipeFood) => {
    if (addingRef.current || !addPanel) return;
    addingRef.current = true;
    const value = parseDecimalInRange(addPanel.amountText, 0.01, addPanel.mode === 'servings' ? MAX_PORTIONS : MAX_AMOUNT);
    if (value === null || value <= 0) {
      addingRef.current = false;
      setAddError(addPanel.mode === 'servings' ? tx('أدخل عدد حصص صحيحًا أكبر من صفر.') : tx('أدخل وزنًا صحيحًا بالجرام أكبر من صفر.'));
      return;
    }
    const { meal, date } = addPanel;
    try {
      const grams = addPanel.mode === 'servings' ? recipePortionGrams(recipe.recipe, value) : value;
      if (!Number.isFinite(grams) || grams <= 0 || grams > MAX_AMOUNT) throw new Error(tx('الكمية الناتجة خارج الحد المسموح (حتى 100000 غ).'));
      addFood(recipe, meal, grams, date);
    } catch (err) {
      addingRef.current = false;
      setAddError(err instanceof Error && err.message ? err.message : tx('تعذر التسجيل. حاول مرة أخرى.'));
      return;
    }
    setSelectedDiaryDate(date);
    setAddPanel(null);
    setToast(tx('سُجّلت {0} في {1}', recipe.name, meal));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  };

  const confirmDeleteNow = (id: string) => {
    deleteRecipe(id);
    setConfirmDelete(null);
    if (form.editingId === id) discard();
    setToast(tx('حُذفت الوصفة. سجلّك السابق لم يتغير.'));
  };

  // Throws on failure so the editor can show the message; guard is released only then.
  const onSave = (recipe: RecipeFood) => {
    if (savedRef.current) return;
    savedRef.current = true;
    try {
      saveRecipe(recipe);
    } catch (err) {
      savedRef.current = false;
      throw err;
    }
    setToast(form.editingId ? tx('حُدّثت الوصفة') : tx('حُفظت الوصفة'));
    setForm(emptyForm());
    setDirty(false);
    setSubmitted(false);
    setMode('list');
    setSourceMealNotice(false);
    setImportPreview(null);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  };

  const requestRecipeImport = async () => {
    if (!importConsent || importMutation.isPending) return;
    const servings = Number(importServings);
    if (!Number.isInteger(servings) || servings < 1 || servings > 12) {
      setImportError(tx('أدخل عدد حصص صحيحًا من 1 إلى 12.'));
      return;
    }
    const recipeSource = importText.trim();
    if (/^http:\/\//i.test(recipeSource)) {
      setImportError(tx('استخدم رابط HTTPS عامًا، أو ألصق نص الوصفة يدويًا.'));
      return;
    }
    if (!/^https:\/\//i.test(recipeSource) && recipeSource.length < 20) {
      setImportError(tx('ألصق نص الوصفة أو أدخل رابط HTTPS عامًا مدعومًا.'));
      return;
    }
    setImportError('');
    try {
      const reply = await importMutation.mutateAsync({
        data: {
          sessionConsent: true,
          language,
          recipeText: recipeSource,
          servings,
          preferences: importPreferences,
          freeRequest: importFreeRequest.trim() || undefined,
          allergies: personalProfile?.allergies ?? [],
        },
      });
      setImportPreview(reply);
      setImportOpen(false);
      setSourceMealNotice(false);
      openForm(importedRecipeForm(reply));
      setToast(tx('راجع المقارنة والمكونات قبل الحفظ.'));
    } catch (error) {
      const status = error && typeof error === 'object' && 'status' in error
        && typeof (error as { status?: unknown }).status === 'number'
        ? (error as { status: number }).status
        : undefined;
      setImportError(status === 401
        ? tx('سجّل الدخول لاستخدام استيراد الوصفات.')
        : status === 402
          ? tx('استيراد الوصفات بالذكاء الاصطناعي متاح للمشتركين.')
          : status === 422
            ? tx('تعذر جلب الرابط بأمان أو مطابقة مكوناته. ألصق نص الوصفة يدويًا إذا كان الإدخال رابطًا، أو جرّب نصًا أبسط.')
            : status === 429
              ? tx('هناك طلب ذكاء اصطناعي آخر قيد المعالجة. انتظر قليلًا ثم أعد المحاولة.')
              : tx('تعذر استيراد الوصفة. تحقق من الإنترنت ثم أعد المحاولة.'));
    }
  };

  const toggleImportPreference = (value: AiRecipeImportInputPreferencesItem) => {
    setImportPreferences((current) => current.includes(value)
      ? current.filter((item) => item !== value)
      : [...current, value]);
  };

  const importPreferenceLabels: Array<[AiRecipeImportInputPreferencesItem, string]> = [
    ['lighter', tx('بديل أخف')],
    ['no_oil', tx('بدون زيت')],
    ['low_sugar', tx('قليل السكر')],
    ['higher_protein', tx('بروتين أعلى')],
    ['gluten_free', tx('بدون غلوتين')],
    ['wheat_free', tx('بدون قمح')],
    ['dairy_free', tx('بدون ألبان')],
    ['nut_free', tx('بدون مكسرات')],
  ];
  const importCaloriesDifference = importPreview
    ? Math.round((importPreview.recipe.originalTotals.calories - importPreview.recipe.totals.calories) / importPreview.recipe.servings)
    : 0;

  return (
    <View style={logicalStyle({ flex: 1, backgroundColor: colors.background })}>
      <Page keyboardAware>
        <View style={logicalStyle(styles.topBar)}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={mode === 'edit' ? tx('العودة إلى قائمة الوصفات') : tx('رجوع')}
            testID="recipes-back"
            hitSlop={6}
            onPress={() => (mode === 'edit' ? setMode('list') : router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
            style={logicalStyle(({ pressed }) => [styles.roundBtn, { backgroundColor: colors.muted, opacity: pressed ? 0.7 : 1 }])}
          >
            <Feather name="arrow-right" size={20} color={colors.foreground} />
          </Pressable>
          <View style={logicalStyle({ flex: 1, alignItems: 'flex-end' })}>
            <Text style={logicalStyle([styles.title, { color: colors.foreground }])}>
              {mode === 'list' ? tx('وصفاتي') : form.editingId ? tx('تعديل الوصفة') : tx('وصفة جديدة')}
            </Text>
            <Text style={logicalStyle([styles.sub, { color: colors.mutedForeground }])}>
              {mode === 'list' ? tx('أكلك البيتي محسوب مرة واحدة، وتسجّله بلمسة') : tx('المكونات بقيمها الأصلية، والوزن النهائي بعد الطبخ')}
            </Text>
          </View>
        </View>

        {mode === 'list' ? (
          <>
            {dirty ? (
              <Card style={logicalStyle([styles.draftNote, { backgroundColor: colors.secondary, borderColor: colors.secondary }])}>
                <Text style={logicalStyle([styles.body, { color: colors.secondaryForeground }])}>
                  {pending
                    ? tx('لديك تعديلات غير محفوظة على «{0}». تجاهلها وفتح {1}؟', form.name.trim() || tx('وصفة جديدة'), pending.kind === 'new' ? tx('وصفة جديدة') : `«${pending.recipe.name}»`)
                    : tx('لديك {0} «{1}».', form.editingId ? tx('تعديلات غير محفوظة على') : tx('وصفة غير محفوظة:'), form.name.trim() || tx('بدون اسم'))}
                </Text>
                <View style={logicalStyle(styles.row)}>
                  <View style={logicalStyle({ flex: 1 })}>
                    <ActionButton title={tx('متابعة التحرير')} onPress={() => openForm(null)} testID="resume-recipe-draft" />
                  </View>
                  <View style={logicalStyle({ flex: 1 })}>
                    <ActionButton title={pending ? tx('تجاهل وافتح') : tx('تجاهل')} secondary onPress={pending ? confirmSwitch : discard} testID="discard-recipe-draft" />
                  </View>
                </View>
              </Card>
            ) : null}

            <View style={logicalStyle(styles.row)}>
              <View style={logicalStyle([styles.searchBox, { backgroundColor: colors.card, borderColor: colors.input }])}>
                <Feather name="search" size={18} color={colors.mutedForeground} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder={tx('ابحث في وصفاتك')}
                  placeholderTextColor={colors.mutedForeground}
                  testID="recipes-search"
                  style={logicalStyle([styles.searchInput, { color: colors.foreground }])}
                />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tx('وصفة جديدة')}
                testID="new-recipe"
                onPress={startNew}
                style={logicalStyle(({ pressed }) => [styles.newBtn, { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 }])}
              >
                <Feather name="plus" size={18} color={colors.primaryForeground} />
                <Text style={logicalStyle([styles.newBtnText, { color: colors.primaryForeground }])}>{tx('جديدة')}</Text>
              </Pressable>
            </View>

            <RecipeSharing recipes={recipes} />
            <ActionButton
              title={importOpen ? tx('إغلاق استيراد الوصفة') : tx('استيراد وصفة وتخصيصها')}
              secondary
              onPress={() => { setImportOpen((open) => !open); setImportError(''); }}
              icon={<Feather name="download" size={16} color={colors.secondaryForeground} />}
              testID="toggle-recipe-import"
            />
            {importOpen ? (
              <Card style={logicalStyle({ gap: 12 })}>
                {dirty ? (
                  <Text style={logicalStyle({ color: colors.destructive, fontSize: 11, lineHeight: 18, textAlign: 'right' })}>
                    {tx('احفظ المسودة الحالية أو تجاهلها قبل استيراد وصفة جديدة.')}
                  </Text>
                ) : null}
                <Text style={logicalStyle([styles.body, { color: colors.foreground, textAlign: 'right' }])}>
                  {tx('ألصق نص المكونات أو الوصفة، أو أدخل رابط HTTPS عامًا. إذا تعذر جلب الصفحة بأمان، سنطلب لصق النص.')}
                </Text>
                <TextInput
                  value={importText}
                  onChangeText={setImportText}
                  multiline
                  maxLength={5000}
                  placeholder={tx('ألصق نص الوصفة هنا أو أدخل رابط HTTPS عامًا')}
                  placeholderTextColor={colors.mutedForeground}
                  testID="recipe-import-text"
                  style={logicalStyle({ minHeight: 110, borderWidth: 1, borderColor: colors.input, borderRadius: 14, backgroundColor: colors.card, color: colors.foreground, padding: 12, textAlign: 'right', textAlignVertical: 'top' })}
                />
                <TextInput
                  value={importServings}
                  onChangeText={setImportServings}
                  keyboardType="number-pad"
                  placeholder={tx('عدد الحصص')}
                  placeholderTextColor={colors.mutedForeground}
                  testID="recipe-import-servings"
                  style={logicalStyle({ minHeight: 46, borderWidth: 1, borderColor: colors.input, borderRadius: 12, backgroundColor: colors.card, color: colors.foreground, paddingHorizontal: 12, textAlign: 'right' })}
                />
                <Text style={logicalStyle([styles.body, { color: colors.mutedForeground, textAlign: 'right' }])}>{tx('اختر ما تريد تغييره')}</Text>
                <View style={logicalStyle({ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 })}>
                  {importPreferenceLabels.map(([value, label]) => {
                    const active = importPreferences.includes(value);
                    return (
                      <Pressable
                        key={value}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        onPress={() => toggleImportPreference(value)}
                        testID={`recipe-import-preference-${value}`}
                        style={logicalStyle({ borderWidth: 1, borderColor: active ? colors.primary : colors.border, borderRadius: 20, paddingHorizontal: 11, paddingVertical: 8, backgroundColor: active ? colors.secondary : colors.card })}
                      >
                        <Text style={logicalStyle({ color: active ? colors.secondaryForeground : colors.foreground, fontSize: 12 })}>{label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <TextInput
                  value={importFreeRequest}
                  onChangeText={setImportFreeRequest}
                  maxLength={500}
                  placeholder={tx('اكتب طلبًا اختياريًا مثل: بدّل الكريمة بزبادي')}
                  placeholderTextColor={colors.mutedForeground}
                  testID="recipe-import-free-request"
                  style={logicalStyle({ minHeight: 46, borderWidth: 1, borderColor: colors.input, borderRadius: 12, backgroundColor: colors.card, color: colors.foreground, paddingHorizontal: 12, textAlign: 'right' })}
                />
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: importConsent }}
                  onPress={() => setImportConsent((value) => !value)}
                  testID="recipe-import-consent"
                  style={logicalStyle({ flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 9 })}
                >
                  <Feather name={importConsent ? 'check-square' : 'square'} size={19} color={colors.primary} />
                  <Text style={logicalStyle({ flex: 1, color: colors.mutedForeground, fontSize: 11, lineHeight: 18, textAlign: 'right' })}>
                    {tx('أوافق على إرسال نص الوصفة أو النص المستخرج من الرابط مع طلب التعديل إلى الذكاء الاصطناعي لهذه الجلسة.')}
                  </Text>
                </Pressable>
                {personalProfile?.allergies?.length ? (
                  <Text style={logicalStyle({ color: colors.mutedForeground, fontSize: 11, lineHeight: 18, textAlign: 'right' })}>
                    {tx('سنستبعد أسماء المكونات المطابقة لحساسيتك، لكن لا يمكن ضمان خلو المنتج أو منع التلوث العرضي. راجع الملصق دائمًا.')}
                  </Text>
                ) : null}
                {importError ? <Text accessibilityLiveRegion="polite" style={logicalStyle({ color: colors.destructive, fontSize: 12, lineHeight: 18, textAlign: 'right' })}>{importError}</Text> : null}
                <ActionButton
                  title={importMutation.isPending ? tx('جارٍ تحليل الوصفة…') : tx('حلّل الوصفة واعرض المقارنة')}
                  onPress={requestRecipeImport}
                  disabled={dirty || !importConsent || importMutation.isPending}
                  testID="submit-recipe-import"
                />
              </Card>
            ) : null}
            <ActionButton
              title={tx('جهّز مقاضي الأسبوع')}
              secondary
              onPress={() => router.push('/shopping-list')}
              icon={<Feather name="shopping-cart" size={16} color={colors.foreground} />}
              testID="open-weekly-shopping-list"
            />

            {recipes.length === 0 ? (
              <Card style={logicalStyle(styles.empty)}>
                <View style={logicalStyle([styles.emptyIcon, { backgroundColor: colors.accent }])}>
                  <Feather name="book-open" size={22} color={colors.accentForeground} />
                </View>
                <Text style={logicalStyle([styles.emptyTitle, { color: colors.foreground }])}>{tx('لا وصفات بعد')}</Text>
                <Text style={logicalStyle([styles.emptyText, { color: colors.mutedForeground }])}>
                  {tx('أضف مكونات طبختك، وعدد الحصص، ووزن القدر بعد الطبخ. نحسب لك الحصة ولكل 100 غ.')}</Text>
                <ActionButton title={tx('أنشئ أول وصفة')} onPress={startNew} testID="empty-new-recipe" />
              </Card>
            ) : filtered.length === 0 ? (
              <Text style={logicalStyle([styles.body, { color: colors.mutedForeground, textAlign: 'center' }])}>{tx('لا وصفة تطابق «')}{query.trim()}».</Text>
            ) : (
              filtered.map((recipe) => (
                <RecipeCard
                  key={recipe.id}
                  recipe={recipe}
                  panel={addPanel?.recipeId === recipe.id ? addPanel : null}
                  addError={addPanel?.recipeId === recipe.id ? addError : ''}
                  confirming={confirmDelete === recipe.id}
                  onOpenAdd={() => openAdd(recipe)}
                  onPanelChange={(p) => { setAddPanel(p); setAddError(''); }}
                  onCommitAdd={() => commitAdd(recipe)}
                  onEdit={() => startEdit(recipe)}
                  onAskDelete={() => { setAddPanel(null); setConfirmDelete(recipe.id); }}
                  onCancelDelete={() => setConfirmDelete(null)}
                  onDelete={() => confirmDeleteNow(recipe.id)}
                />
              ))
            )}
          </>
        ) : (
          <>
            {importPreview ? (
              <Card style={logicalStyle({ gap: 9, borderColor: colors.accent })}>
                <Text style={logicalStyle([styles.emptyTitle, { color: colors.foreground, textAlign: 'right' }])}>{tx('مقارنة تقديرية لكل حصة')}</Text>
                <NutritionRow
                  title={tx('الوصفة الأصلية')}
                  n={{
                    calories: importPreview.recipe.originalTotals.calories / importPreview.recipe.servings,
                    protein: importPreview.recipe.originalTotals.protein / importPreview.recipe.servings,
                    carbs: importPreview.recipe.originalTotals.carbs / importPreview.recipe.servings,
                    fat: importPreview.recipe.originalTotals.fat / importPreview.recipe.servings,
                  }}
                />
                <NutritionRow
                  title={tx('الوصفة المعدّلة')}
                  n={{
                    calories: importPreview.recipe.totals.calories / importPreview.recipe.servings,
                    protein: importPreview.recipe.totals.protein / importPreview.recipe.servings,
                    carbs: importPreview.recipe.totals.carbs / importPreview.recipe.servings,
                    fat: importPreview.recipe.totals.fat / importPreview.recipe.servings,
                  }}
                />
                <Text style={logicalStyle({ color: importCaloriesDifference >= 0 ? colors.protein : colors.mutedForeground, fontSize: 12, fontWeight: '800', textAlign: 'right' })}>
                  {importCaloriesDifference >= 0
                    ? tx('التوفير التقديري: {0} سعرة لكل حصة.', importCaloriesDifference)
                    : tx('الزيادة التقديرية: {0} سعرة لكل حصة.', Math.abs(importCaloriesDifference))}
                </Text>
                <Text style={logicalStyle({ color: colors.mutedForeground, fontSize: 11, lineHeight: 18, textAlign: 'right' })}>
                  {importPreview.recipe.changes.join(' · ')}
                </Text>
                <Text style={logicalStyle({ color: colors.mutedForeground, fontSize: 10, lineHeight: 17, textAlign: 'right' })}>
                  {importPreview.recipe.safetyNote}
                </Text>
              </Card>
            ) : null}
            {sourceMealNotice ? (
              <Card style={logicalStyle({ gap: 7, borderColor: colors.accent })}>
                <Text style={logicalStyle({ color: colors.foreground, textAlign: 'right', lineHeight: 21 })}>
                  {tx('أخذنا المكونات من الوجبة المسجلة. راجع الكميات وأدخل وزن الوصفة بعد الطبخ؛ لم نجمع الأوزان تلقائيًا.')}
                </Text>
              </Card>
            ) : null}
            <RecipeEditor
              form={form}
              submitted={submitted}
              onChange={(next) => { setForm(next); setDirty(true); }}
              onSubmitAttempt={() => setSubmitted(true)}
              onSave={onSave}
              onCancel={discard}
              pickFrom={{ customFoods, productLibrary, entries }}
            />
          </>
        )}
      </Page>
      {toast ? (
        <View pointerEvents="none" style={logicalStyle([styles.toast, { backgroundColor: colors.foreground }])}>
          <Text style={logicalStyle([styles.toastText, { color: colors.background }])}>{toast}</Text>
        </View>
      ) : null}
    </View>
  );
}
