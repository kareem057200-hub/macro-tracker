import AsyncStorage from '@react-native-async-storage/async-storage';
import { Feather } from '@/components/SafeFeather';
import { ActionButton, Card, Page, SectionTitle } from '@/components/MacroUI';
import { AppText as Text } from '@/components/AppTypography';
import { useMacro, todayKey } from '@/context/MacroContext';
import { usePrivateOwner } from '@/hooks/usePrivateOwner';
import { useColors } from '@/hooks/useColors';
import { useUiLanguage, tx, formatLocalDate, logicalStyle } from '@/lib/i18n';
import { isRecipeFood, type RecipeFood } from '@/lib/recipes';
import {
  buildWeeklyShoppingItems,
  getWeekStartSunday,
  SHOPPING_CATEGORY_ORDER,
  type ShoppingCategory,
  type ShoppingRecipeSelection,
} from '@/lib/weekly-shopping-list';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

const SHOPPING_LIST_KEY = 'macro-weekly-shopping-list-v1';

type ShoppingPlan = {
  weekStart: string;
  selections: ShoppingRecipeSelection[];
  checkedItemIds: string[];
};

type ShoppingState = {
  storageKey: string;
  plan: ShoppingPlan;
  ready: boolean;
};

const EMPTY_PLAN = (weekStart: string): ShoppingPlan => ({
  weekStart,
  selections: [],
  checkedItemIds: [],
});

function readPlan(raw: string | null, weekStart: string): ShoppingPlan {
  if (!raw) return EMPTY_PLAN(weekStart);
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object' || Array.isArray(value)) return EMPTY_PLAN(weekStart);
    const plan = value as Record<string, unknown>;
    if (plan.weekStart !== weekStart || !Array.isArray(plan.selections) || !Array.isArray(plan.checkedItemIds)) {
      return EMPTY_PLAN(weekStart);
    }
    const selections = plan.selections.filter((entry): entry is ShoppingRecipeSelection =>
      !!entry && typeof entry === 'object'
      && typeof (entry as ShoppingRecipeSelection).recipeId === 'string'
      && Number.isFinite((entry as ShoppingRecipeSelection).servings)
      && (entry as ShoppingRecipeSelection).servings > 0,
    );
    const checkedItemIds = plan.checkedItemIds.filter((id): id is string => typeof id === 'string');
    return { weekStart, selections, checkedItemIds };
  } catch {
    return EMPTY_PLAN(weekStart);
  }
}

function categoryLabel(category: ShoppingCategory) {
  if (category === 'protein') return tx('بروتين');
  if (category === 'produce') return tx('خضار وفواكه');
  if (category === 'dairy') return tx('ألبان');
  if (category === 'grains') return tx('حبوب ونشويات');
  return tx('أخرى');
}

export default function ShoppingListScreen() {
  useUiLanguage();
  const colors = useColors();
  const owner = usePrivateOwner();
  const storageKey = owner.key(SHOPPING_LIST_KEY);
  const { customFoods } = useMacro();
  const weekStart = getWeekStartSunday(todayKey()) ?? todayKey();
  const recipes = useMemo(
    () => customFoods.filter(isRecipeFood) as RecipeFood[],
    [customFoods],
  );
  const [state, setState] = useState<ShoppingState>({
    storageKey,
    plan: EMPTY_PLAN(weekStart),
    ready: false,
  });
  const [saveError, setSaveError] = useState('');
  const plan = state.storageKey === storageKey && state.plan.weekStart === weekStart
    ? state.plan
    : EMPTY_PLAN(weekStart);
  const ready = state.storageKey === storageKey && state.plan.weekStart === weekStart && state.ready;
  const shoppingItems = useMemo(
    () => buildWeeklyShoppingItems(recipes, plan.selections, plan.checkedItemIds),
    [recipes, plan],
  );

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(storageKey)
      .then((raw) => {
        if (!active) return;
        setState({ storageKey, plan: readPlan(raw, weekStart), ready: true });
      })
      .catch(() => {
        if (!active) return;
        setSaveError(tx('تعذر قراءة قائمة المشتريات المحفوظة.'));
        setState({ storageKey, plan: EMPTY_PLAN(weekStart), ready: true });
      });
    return () => { active = false; };
  }, [storageKey, weekStart]);

  useEffect(() => {
    if (!ready) return;
    let active = true;
    void AsyncStorage.setItem(storageKey, JSON.stringify(plan))
      .then(() => { if (active) setSaveError(''); })
      .catch(() => { if (active) setSaveError(tx('تعذر حفظ قائمة المشتريات على هذا الجهاز.')); });
    return () => { active = false; };
  }, [plan, ready, storageKey]);

  const updatePlan = (update: (current: ShoppingPlan) => ShoppingPlan) => {
    setState((current) => {
      const currentPlan = current.storageKey === storageKey && current.plan.weekStart === weekStart
        ? current.plan
        : EMPTY_PLAN(weekStart);
      return { storageKey, plan: update(currentPlan), ready: true };
    });
  };

  const toggleRecipe = (recipe: RecipeFood) => {
    updatePlan((current) => {
      const exists = current.selections.some((selection) => selection.recipeId === recipe.id);
      const selections = exists
        ? current.selections.filter((selection) => selection.recipeId !== recipe.id)
        : [...current.selections, { recipeId: recipe.id, servings: recipe.recipe.servings }];
      const remainingItems = buildWeeklyShoppingItems(recipes, selections);
      const remainingIds = new Set(remainingItems.map((item) => item.id));
      return {
        ...current,
        selections,
        checkedItemIds: current.checkedItemIds.filter((id) => remainingIds.has(id)),
      };
    });
  };

  const changeServings = (recipeId: string, delta: number) => {
    updatePlan((current) => ({
      ...current,
      selections: current.selections.map((selection) => selection.recipeId === recipeId
        ? { ...selection, servings: Math.min(20, Math.max(0.5, Math.round((selection.servings + delta) * 2) / 2)) }
        : selection),
    }));
  };

  const toggleChecked = (itemId: string) => {
    updatePlan((current) => ({
      ...current,
      checkedItemIds: current.checkedItemIds.includes(itemId)
        ? current.checkedItemIds.filter((id) => id !== itemId)
        : [...current.checkedItemIds, itemId],
    }));
  };

  const endDate = new Date(`${weekStart}T12:00:00`);
  endDate.setDate(endDate.getDate() + 6);
  const weekLabel = weekStart
    ? tx('من {0} إلى {1}', formatLocalDate(new Date(`${weekStart}T12:00:00`), { day: 'numeric', month: 'short' }), formatLocalDate(endDate, { day: 'numeric', month: 'short' }))
    : '';

  return (
    <Page>
      <View style={logicalStyle(styles.topBar)}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tx('رجوع')}
          onPress={() => router.canGoBack() ? router.back() : router.replace('/recipes')}
          style={logicalStyle([styles.backButton, { backgroundColor: colors.muted }])}
          testID="shopping-list-back"
        >
          <Feather name="arrow-right" size={19} color={colors.foreground} />
        </Pressable>
        <View style={logicalStyle(styles.titleCopy)}>
          <Text style={logicalStyle([styles.title, { color: colors.foreground }])}>{tx('مقاضي الأسبوع')}</Text>
          <Text style={logicalStyle([styles.subtitle, { color: colors.mutedForeground }])}>{weekLabel}</Text>
        </View>
      </View>

      <Card style={logicalStyle(styles.introCard)}>
        <Text style={logicalStyle([styles.body, { color: colors.mutedForeground }])}>
          {tx('اختر وصفاتك لهذا الأسبوع، وسنجمع مكوناتها وكمياتها في قائمة واحدة قابلة للتحديد أثناء التسوق.')}
        </Text>
      </Card>

      {saveError ? (
        <Card style={logicalStyle([styles.errorCard, { borderColor: colors.destructive }])}>
          <Text style={logicalStyle([styles.body, { color: colors.destructive }])}>{saveError}</Text>
        </Card>
      ) : null}

      <SectionTitle>{tx('وصفات هذا الأسبوع')}</SectionTitle>
      {!ready ? (
        <Card><Text style={logicalStyle([styles.body, { color: colors.mutedForeground }])}>{tx('جارٍ تحميل المقاضي...')}</Text></Card>
      ) : recipes.length === 0 ? (
        <Card style={logicalStyle(styles.emptyCard)}>
          <Feather name="book-open" size={22} color={colors.mutedForeground} />
          <Text style={logicalStyle([styles.body, { color: colors.mutedForeground }])}>
            {tx('احفظ وصفاتك أولًا لتجميع مكوناتها في قائمة الأسبوع.')}
          </Text>
          <ActionButton title={tx('افتح وصفاتي')} onPress={() => router.replace('/recipes')} testID="shopping-list-open-recipes" />
        </Card>
      ) : (
        recipes.map((recipe) => {
          const selection = plan.selections.find((item) => item.recipeId === recipe.id);
          const selected = !!selection;
          return (
            <Card key={recipe.id} style={logicalStyle(styles.recipeCard)}>
              <View style={logicalStyle(styles.recipeRow)}>
                <View style={logicalStyle(styles.recipeCopy)}>
                  <Text style={logicalStyle([styles.recipeName, { color: colors.foreground }])}>{recipe.name}</Text>
                  <Text style={logicalStyle([styles.bodySmall, { color: colors.mutedForeground }])}>
                    {tx('{0} مكونات', recipe.recipe.ingredients.length)}
                  </Text>
                </View>
                {selected ? (
                  <View style={logicalStyle(styles.servingControls)}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={tx('تقليل الحصص')}
                      disabled={(selection?.servings ?? 0) <= 0.5}
                      onPress={() => changeServings(recipe.id, -0.5)}
                      style={logicalStyle([styles.stepButton, { borderColor: colors.border }])}
                      testID={`shopping-servings-minus-${recipe.id}`}
                    >
                      <Feather name="minus" size={15} color={colors.foreground} />
                    </Pressable>
                    <Text style={logicalStyle([styles.servings, { color: colors.foreground }])}>
                      {tx('{0} حصة', selection?.servings ?? 0)}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={tx('زيادة الحصص')}
                      disabled={(selection?.servings ?? 0) >= 20}
                      onPress={() => changeServings(recipe.id, 0.5)}
                      style={logicalStyle([styles.stepButton, { borderColor: colors.border }])}
                      testID={`shopping-servings-plus-${recipe.id}`}
                    >
                      <Feather name="plus" size={15} color={colors.foreground} />
                    </Pressable>
                  </View>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={tx('أضف {0} للمقاضي', recipe.name)}
                    onPress={() => toggleRecipe(recipe)}
                    style={logicalStyle([styles.addButton, { backgroundColor: colors.primary }])}
                    testID={`shopping-add-recipe-${recipe.id}`}
                  >
                    <Feather name="plus" size={16} color={colors.primaryForeground} />
                    <Text style={logicalStyle([styles.addButtonText, { color: colors.primaryForeground }])}>{tx('أضف')}</Text>
                  </Pressable>
                )}
              </View>
              {selected ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tx('إزالة {0} من المقاضي', recipe.name)}
                  onPress={() => toggleRecipe(recipe)}
                  style={logicalStyle(styles.removeButton)}
                  testID={`shopping-remove-recipe-${recipe.id}`}
                >
                  <Text style={logicalStyle([styles.removeText, { color: colors.destructive }])}>{tx('إزالة من القائمة')}</Text>
                </Pressable>
              ) : null}
            </Card>
          );
        })
      )}

      <SectionTitle>{tx('قائمة التسوق')}</SectionTitle>
      {shoppingItems.length === 0 ? (
        <Card style={logicalStyle(styles.emptyCard)}>
          <Feather name="shopping-cart" size={22} color={colors.mutedForeground} />
          <Text style={logicalStyle([styles.body, { color: colors.mutedForeground }])}>
            {tx('أضف وصفة واحدة على الأقل لتظهر مكوناتها هنا.')}
          </Text>
        </Card>
      ) : (
        SHOPPING_CATEGORY_ORDER.map((category) => {
          const items = shoppingItems.filter((item) => item.category === category);
          if (!items.length) return null;
          return (
            <Card key={category} style={logicalStyle(styles.categoryCard)}>
              <Text style={logicalStyle([styles.categoryTitle, { color: colors.foreground }])}>{categoryLabel(category)}</Text>
              {items.map((item) => {
                const checked = plan.checkedItemIds.includes(item.id);
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked }}
                    accessibilityLabel={tx('{0}، {1} {2}', item.name, item.amount, item.unit)}
                    onPress={() => toggleChecked(item.id)}
                    style={logicalStyle([styles.shoppingItem, { borderBottomColor: colors.border }])}
                    testID={`shopping-item-${item.id}`}
                  >
                    <View style={logicalStyle(styles.itemCopy)}>
                      <Text style={logicalStyle([styles.itemName, { color: checked ? colors.mutedForeground : colors.foreground, textDecorationLine: checked ? 'line-through' : 'none' }])}>
                        {item.name}
                      </Text>
                      <Text style={logicalStyle([styles.itemAmount, { color: colors.mutedForeground }])}>
                        {tx('{0} {1}', item.amount, item.unit)}
                      </Text>
                    </View>
                    <Feather name={checked ? 'check-square' : 'square'} size={21} color={checked ? colors.primary : colors.mutedForeground} />
                  </Pressable>
                );
              })}
            </Card>
          );
        })
      )}
      {shoppingItems.length ? (
        <Text style={logicalStyle([styles.footerHint, { color: colors.mutedForeground }])}>
          {tx('المكونات والكميات مأخوذة من وصفاتك المحفوظة، ويمكن تعديل حصص كل وصفة.')}
        </Text>
      ) : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, marginBottom: 10 },
  backButton: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  titleCopy: { flex: 1, alignItems: 'flex-end', gap: 2 },
  title: { fontSize: 23, lineHeight: 30, fontWeight: '900', textAlign: 'right' },
  subtitle: { fontSize: 12, fontWeight: '600', textAlign: 'right' },
  introCard: { marginBottom: 10 },
  errorCard: { borderWidth: 1, marginBottom: 8 },
  body: { fontSize: 14, lineHeight: 21, textAlign: 'right' },
  bodySmall: { fontSize: 12, textAlign: 'right' },
  emptyCard: { alignItems: 'center', gap: 12, paddingVertical: 20 },
  recipeCard: { gap: 8 },
  recipeRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  recipeCopy: { flex: 1, alignItems: 'flex-end', gap: 3 },
  recipeName: { fontSize: 15, fontWeight: '800', textAlign: 'right' },
  addButton: { minHeight: 36, borderRadius: 12, paddingHorizontal: 12, flexDirection: 'row-reverse', alignItems: 'center', gap: 4 },
  addButtonText: { fontSize: 12, fontWeight: '800' },
  servingControls: { flexDirection: 'row-reverse', alignItems: 'center', gap: 7 },
  stepButton: { width: 32, height: 32, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  servings: { minWidth: 56, textAlign: 'center', fontSize: 12, fontWeight: '800' },
  removeButton: { alignSelf: 'flex-start', paddingVertical: 4 },
  removeText: { fontSize: 11, fontWeight: '700' },
  categoryCard: { marginBottom: 8 },
  categoryTitle: { fontSize: 15, fontWeight: '900', textAlign: 'right', marginBottom: 5 },
  shoppingItem: { minHeight: 52, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  itemCopy: { flex: 1, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  itemName: { flex: 1, fontSize: 14, fontWeight: '700', textAlign: 'right' },
  itemAmount: { fontSize: 12, fontWeight: '700', minWidth: 70, textAlign: 'left', writingDirection: 'ltr' },
  footerHint: { fontSize: 12, lineHeight: 18, textAlign: 'right', marginBottom: 12 },
});
