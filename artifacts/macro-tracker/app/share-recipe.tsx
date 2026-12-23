'use no memo';
import { Feather } from '@/components/SafeFeather';
import { ActionButton, Heading, Page } from '@/components/MacroUI';
import { AppText as Text } from '@/components/AppTypography';
import { useMacro } from '@/context/MacroContext';
import { useColors } from '@/hooks/useColors';
import { useUiLanguage, tx, logicalStyle } from '@/lib/i18n';
import { isRecipeFood, type RecipeFood } from '@/lib/recipes';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useRef, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

function perServing(food: RecipeFood) {
  const total = (key: 'calories' | 'protein' | 'carbs' | 'fat') =>
    Math.round(food.recipe.ingredients.reduce((sum, item) => sum + item.food[key] * item.amount / 100, 0) / food.recipe.servings);
  return { calories: total('calories'), protein: total('protein'), carbs: total('carbs'), fat: total('fat') };
}

function formatAmount(amount: number) {
  if (Number.isInteger(amount)) return String(amount);
  const rounded = Math.round(amount * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

/** One recipe when `id` is given, otherwise a summary of all saved recipes. */
export default function ShareRecipeScreen() {
  useUiLanguage();
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { customFoods } = useMacro();
  const recipes = customFoods.filter(isRecipeFood) as RecipeFood[];
  const recipe = id ? recipes.find((item) => item.id === id) : undefined;
  const cardRef = useRef<View>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const share = async () => {
    setBusy(true);
    setError('');
    let uri: string | null = null;
    try {
      if (!(await Sharing.isAvailableAsync())) throw new Error('unavailable');
      uri = await captureRef(cardRef, { format: 'png', quality: 1, result: 'tmpfile' });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png' });
    } catch {
      setError(tx('تعذر تجهيز الصورة للمشاركة. حاول مرة أخرى.'));
    } finally {
      if (uri) await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
      setBusy(false);
    }
  };

  const macros = recipe ? perServing(recipe) : null;
  const macroColumns = macros
    ? [
        { key: 'calories', label: tx('السعرات'), value: macros.calories, unit: tx('سعرة'), color: colors.primary },
        { key: 'protein', label: tx('بروتين'), value: macros.protein, unit: tx('غ'), color: colors.protein },
        { key: 'carbs', label: tx('كارب'), value: macros.carbs, unit: tx('غ'), color: colors.carbs },
        { key: 'fat', label: tx('دهون'), value: macros.fat, unit: tx('غ'), color: colors.fat },
      ]
    : [];

  return (
    <Page>
      <View style={logicalStyle({ flexDirection: 'row-reverse', alignItems: 'center', gap: 12, marginBottom: 12 })}>
        <Pressable accessibilityRole="button" accessibilityLabel={tx('رجوع')}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/recipes'))}
          style={{ width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.muted }}>
          <Feather name="arrow-right" size={19} color={colors.foreground} />
        </Pressable>
        <View style={logicalStyle({ flex: 1, alignItems: 'flex-end' })}>
          <Heading title={recipe ? tx('بطاقة الوصفة') : tx('بطاقة وصفاتي')} />
        </View>
      </View>

      <View
        ref={cardRef}
        collapsable={false}
        style={{
          backgroundColor: colors.card,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: 28,
          padding: 18,
          gap: 15,
        }}
      >
        {recipe && macros ? (
          <>
            <View style={logicalStyle({ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 8 })}>
              <View style={logicalStyle({ flexDirection: 'row-reverse', alignItems: 'center', gap: 6, backgroundColor: colors.secondary, borderColor: colors.border, borderWidth: 1, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5 })}>
                <Feather name="activity" size={13} color={colors.primary} />
                <Text style={logicalStyle({ color: colors.foreground, fontSize: 12, fontWeight: '800' })}>{tx('ماكروز')}</Text>
              </View>
              <View style={{ backgroundColor: colors.muted, borderColor: colors.border, borderWidth: 1, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5 }}>
                <Text style={logicalStyle({ color: colors.mutedForeground, fontSize: 11.5, fontWeight: '700' })}>
                  {tx('{0} حصة · {1} غ', recipe.recipe.servings, formatAmount(recipe.recipe.yieldGrams))}
                </Text>
              </View>
            </View>

            <View style={{ alignItems: 'center', gap: 4 }}>
              <Text style={logicalStyle({ color: colors.foreground, fontSize: 22, lineHeight: 32, fontWeight: '800', textAlign: 'center' })}>
                {recipe.name}
              </Text>
              {recipe.recipe.servings > 1 ? (
                <Text style={logicalStyle({ color: colors.mutedForeground, fontSize: 12, textAlign: 'center' })}>
                  {tx('القيم الغذائية للحصة الواحدة')}
                </Text>
              ) : null}
            </View>

            <View style={logicalStyle({ flexDirection: 'row-reverse', alignItems: 'stretch', backgroundColor: colors.secondary, borderColor: colors.border, borderWidth: 1, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 5 })}>
              {macroColumns.map((column, index) => (
                <React.Fragment key={column.key}>
                  {index > 0 ? <View style={{ width: 1, backgroundColor: colors.border, marginVertical: 4 }} /> : null}
                  <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
                    <View style={logicalStyle({ flexDirection: 'row-reverse', alignItems: 'baseline', gap: 2 })}>
                      <Text style={{ color: column.color, fontSize: column.key === 'calories' ? 20 : 18, fontWeight: '800', lineHeight: 25 }}>
                        {column.value}
                      </Text>
                      <Text style={{ color: colors.mutedForeground, fontSize: 10, fontWeight: '600' }}>{column.unit}</Text>
                    </View>
                    <Text style={{ color: colors.mutedForeground, fontSize: 11, fontWeight: '600' }}>{column.label}</Text>
                  </View>
                </React.Fragment>
              ))}
            </View>

            <View style={{ gap: 8 }}>
              <View style={logicalStyle({ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 })}>
                <Text style={logicalStyle({ color: colors.foreground, fontSize: 14, fontWeight: '800' })}>{tx('المكونات')}</Text>
                {recipe.recipe.servings > 1 ? (
                  <Text style={logicalStyle({ color: colors.mutedForeground, fontSize: 11 })}>{tx('لكامل الوصفة')}</Text>
                ) : null}
              </View>
              {recipe.recipe.ingredients.map((item) => {
                const unit = item.food.nutritionBasis === '100ml' ? tx('مل') : tx('غ');
                const calories = Math.round(item.food.calories * item.amount / 100);
                return (
                  <View key={item.id} style={logicalStyle({ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.muted, borderColor: colors.border, borderWidth: 1, borderRadius: 14, paddingVertical: 9, paddingHorizontal: 12, gap: 10 })}>
                    <View style={logicalStyle({ flex: 1, alignItems: 'flex-end', gap: 2 })}>
                      <Text numberOfLines={2} style={logicalStyle({ color: colors.foreground, fontSize: 13, lineHeight: 19, fontWeight: '700', textAlign: 'right' })}>
                        {item.food.name}
                      </Text>
                      <Text style={logicalStyle({ color: colors.mutedForeground, fontSize: 11 })}>
                        {formatAmount(item.amount)} {unit}
                      </Text>
                    </View>
                    <View style={{ backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 4 }}>
                      <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '800' }}>{calories} {tx('سعرة')}</Text>
                    </View>
                  </View>
                );
              })}
            </View>

            {recipe.recipe.notes.trim() ? (
              <View style={logicalStyle({ flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 8, backgroundColor: colors.secondary, borderColor: colors.border, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10 })}>
                <Feather name="file-text" size={14} color={colors.mutedForeground} style={{ marginTop: 2 }} />
                <Text numberOfLines={4} style={logicalStyle({ flex: 1, color: colors.mutedForeground, fontSize: 12, lineHeight: 18, textAlign: 'right' })}>
                  {recipe.recipe.notes.trim()}
                </Text>
              </View>
            ) : null}
          </>
        ) : (
          <>
            <View style={{ alignItems: 'center', gap: 7 }}>
              <Feather name="book-open" size={25} color={colors.primary} />
              <Text style={logicalStyle({ color: colors.foreground, fontSize: 22, fontWeight: '800', textAlign: 'center' })}>{tx('وصفاتي')}</Text>
              <Text style={logicalStyle({ color: colors.mutedForeground, fontSize: 12, textAlign: 'center' })}>{tx('{0} وصفة محفوظة', recipes.length)}</Text>
            </View>
            {recipes.length > 0 ? (
              <View style={{ gap: 8 }}>
                {recipes.slice(0, 8).map((item) => {
                  const values = perServing(item);
                  return (
                    <View key={item.id} style={logicalStyle({ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.muted, borderColor: colors.border, borderWidth: 1, borderRadius: 15, paddingVertical: 11, paddingHorizontal: 12, gap: 10 })}>
                      <View style={logicalStyle({ flex: 1, alignItems: 'flex-end', gap: 5 })}>
                        <Text numberOfLines={2} style={logicalStyle({ color: colors.foreground, fontSize: 13, lineHeight: 19, fontWeight: '800', textAlign: 'right' })}>{item.name}</Text>
                        <View style={logicalStyle({ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 7 })}>
                          <Text style={{ color: colors.protein, fontSize: 11, fontWeight: '700' }}>{tx('بروتين {0}غ', values.protein)}</Text>
                          <Text style={{ color: colors.carbs, fontSize: 11, fontWeight: '700' }}>{tx('كارب {0}غ', values.carbs)}</Text>
                          <Text style={{ color: colors.fat, fontSize: 11, fontWeight: '700' }}>{tx('دهون {0}غ', values.fat)}</Text>
                        </View>
                      </View>
                      <View style={{ backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 11, minWidth: 60, alignItems: 'center', paddingVertical: 5, paddingHorizontal: 7 }}>
                        <Text style={{ color: colors.primary, fontSize: 16, fontWeight: '800' }}>{values.calories}</Text>
                        <Text style={{ color: colors.mutedForeground, fontSize: 10 }}>{tx('سعرة')}</Text>
                      </View>
                    </View>
                  );
                })}
                {recipes.length > 8 ? <Text style={logicalStyle({ color: colors.mutedForeground, fontSize: 12, textAlign: 'center' })}>{tx('و{0} غيرها', recipes.length - 8)}</Text> : null}
              </View>
            ) : (
              <View style={{ backgroundColor: colors.muted, borderColor: colors.border, borderWidth: 1, borderRadius: 15, paddingVertical: 20, paddingHorizontal: 14, alignItems: 'center' }}>
                <Text style={logicalStyle({ color: colors.mutedForeground, fontSize: 13, textAlign: 'center' })}>{tx('لا توجد وصفات محفوظة بعد')}</Text>
              </View>
            )}
          </>
        )}
        <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10, alignItems: 'center' }}>
          <Text style={logicalStyle({ color: colors.mutedForeground, fontSize: 11, textAlign: 'center', fontWeight: '600' })}>
            {tx('ماكروز · حساب السعرات والماكروز')}
          </Text>
        </View>
      </View>

      {error ? <Text style={logicalStyle({ color: colors.destructive, textAlign: 'center', marginTop: 8 })}>{error}</Text> : null}
      <View style={{ marginTop: 12 }}>
        <ActionButton title={busy ? tx('جارٍ تجهيز البطاقة') : tx('شارك الصورة')} onPress={() => void share()}
          disabled={busy || Platform.OS === 'web' || recipes.length === 0} testID="share-recipe-image" />
      </View>
    </Page>
  );
}
