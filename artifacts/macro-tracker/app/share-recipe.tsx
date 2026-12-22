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

  const line = (text: string, size: number, color: string, weight: '400' | '800' = '400') => (
    <Text style={logicalStyle({ color, fontSize: size, lineHeight: size * 1.7, fontWeight: weight, textAlign: 'center' })}>{text}</Text>
  );
  const macros = recipe ? perServing(recipe) : null;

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

      <View ref={cardRef} collapsable={false} style={{ backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 24, padding: 22, gap: 10 }}>
        {line(tx('ماكروز'), 16, colors.foreground, '800')}
        {recipe && macros ? (
          <>
            {line(recipe.name, 24, colors.foreground, '800')}
            {line(String(macros.calories), 44, colors.primary, '800')}
            {line(tx('سعرة للحصة'), 13, colors.mutedForeground)}
            {line(tx('بروتين {0} غ · كربوهيدرات {1} غ · دهون {2} غ', macros.protein, macros.carbs, macros.fat), 14, colors.foreground, '800')}
            {line(recipe.recipe.ingredients.map((item) => `${item.food.name} (${item.amount})`).join(' · '), 13, colors.mutedForeground)}
          </>
        ) : (
          <>
            {line(tx('وصفاتي: {0}', recipes.length), 22, colors.foreground, '800')}
            {recipes.slice(0, 8).map((item) => (
              <View key={item.id}>{line(tx('{0} · {1} سعرة للحصة', item.name, perServing(item).calories), 14, colors.foreground)}</View>
            ))}
            {recipes.length > 8 ? line(tx('و{0} غيرها', recipes.length - 8), 13, colors.mutedForeground) : null}
          </>
        )}
      </View>

      {error ? <Text style={logicalStyle({ color: colors.destructive, textAlign: 'center', marginTop: 8 })}>{error}</Text> : null}
      <View style={{ marginTop: 12 }}>
        <ActionButton title={busy ? tx('جارٍ تجهيز البطاقة') : tx('شارك الصورة')} onPress={() => void share()}
          disabled={busy || Platform.OS === 'web' || recipes.length === 0} testID="share-recipe-image" />
      </View>
    </Page>
  );
}
