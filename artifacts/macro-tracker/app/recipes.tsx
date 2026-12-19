'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import { Feather } from '@/components/SafeFeather';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { ActionButton, Card, Page } from '@/components/MacroUI';
import { RecipeCard } from '@/components/recipes/RecipeCard';
import { RecipeEditor } from '@/components/recipes/RecipeEditor';
import { RecipeSharing } from '@/components/recipes/RecipeSharing';
import { MAX_AMOUNT, MAX_PORTIONS, emptyForm, newId, styles, type AddPanel, type Form } from '@/components/recipes/shared';
import { useMacro, type DiaryEntry } from '@/context/MacroContext';
import { useColors } from '@/hooks/useColors';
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
  useUiLanguage();
  const colors = useColors();
  const { customFoods, productLibrary, entries, saveRecipe, deleteRecipe, addFood, selectedDiaryDate, setSelectedDiaryDate } = useMacro();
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
    setSourceMealNotice(false);
    if (dirty && form.editingId) { setPending({ kind: 'new' }); return; }
    openForm(dirty ? null : emptyForm());
  };
  const startEdit = (recipe: RecipeFood) => {
    setSourceMealNotice(false);
    if (dirty && form.editingId === recipe.id) { openForm(null); return; }
    if (dirty) { setPending({ kind: 'edit', recipe }); return; }
    openForm(formFromRecipe(recipe));
  };
  const confirmSwitch = () => {
    if (!pending) return;
    openForm(pending.kind === 'new' ? emptyForm() : formFromRecipe(pending.recipe));
  };
  const discard = () => { setForm(emptyForm()); setDirty(false); setSubmitted(false); setPending(null); setMode('list'); setSourceMealNotice(false); };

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
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  };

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
