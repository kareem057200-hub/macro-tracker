'use no memo';
import { tx, useUiLanguage, mealLabel , logicalStyle} from '@/lib/i18n';
import { Feather } from '@/components/SafeFeather';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { ActionButton, Card, Field } from '@/components/MacroUI';
import { useColors } from '@/hooks/useColors';
import type { RecipeFood } from '@/lib/recipes';
import { parseDecimalInRange } from '@/lib/number-input';
import { Chip, IconBtn, MAX_AMOUNT, MAX_PORTIONS, MEALS, r1, styles, type AddPanel } from './shared';

export function RecipeCard({
  recipe, panel, addError, confirming, onOpenAdd, onPanelChange, onCommitAdd, onEdit, onAskDelete, onCancelDelete, onDelete,
}: {
  recipe: RecipeFood;
  panel: AddPanel | null;
  addError: string;
  confirming: boolean;
  onOpenAdd: () => void;
  onPanelChange: (p: AddPanel | null) => void;
  onCommitAdd: () => void;
  onEdit: () => void;
  onAskDelete: () => void;
  onCancelDelete: () => void;
  onDelete: () => void;
}) {
  useUiLanguage();
  const colors = useColors();
  const { recipe: def } = recipe;
  const portionGrams = def.yieldGrams / def.servings;
  const perServing = {
    calories: (recipe.calories * portionGrams) / 100,
    protein: (recipe.protein * portionGrams) / 100,
    carbs: (recipe.carbs * portionGrams) / 100,
    fat: (recipe.fat * portionGrams) / 100,
  };
  const amount = panel ? parseDecimalInRange(panel.amountText, 0.01, panel.mode === 'servings' ? MAX_PORTIONS : MAX_AMOUNT) : null;
  const grams = panel && amount ? (panel.mode === 'servings' ? amount * portionGrams : amount) : 0;

  return (
    <Card style={logicalStyle(styles.recipeCard)}>
      <View style={logicalStyle(styles.recipeHead)}>
        <View style={logicalStyle({ flex: 1, alignItems: 'flex-end', gap: 3 })}>
          <Text style={logicalStyle([styles.recipeName, { color: colors.foreground }])}>{recipe.name}</Text>
          <Text style={logicalStyle([styles.meta, { color: colors.mutedForeground }])}>
            {def.ingredients.length} {tx(' مكونات · ')}{def.servings} {tx(' حصص · ')}{r1(portionGrams)} {tx(' غ للحصة')}</Text>
        </View>
        <View style={logicalStyle([styles.kcalPill, { backgroundColor: colors.accent }])}>
          <Text style={logicalStyle([styles.kcalNum, { color: colors.accentForeground }])}>{Math.round(perServing.calories)}</Text>
          <Text style={logicalStyle([styles.kcalLbl, { color: colors.accentForeground }])}>{tx('سعرة/حصة')}</Text>
        </View>
      </View>
      <View style={logicalStyle(styles.macroLine)}>
        <Text style={logicalStyle([styles.macroTxt, { color: colors.protein }])}>{tx('بروتين ')}{r1(perServing.protein)} {tx(' غ')}</Text>
        <Text style={logicalStyle([styles.macroTxt, { color: colors.carbs }])}>{tx('كارب ')}{r1(perServing.carbs)} {tx(' غ')}</Text>
        <Text style={logicalStyle([styles.macroTxt, { color: colors.fat }])}>{tx('دهون ')}{r1(perServing.fat)} {tx(' غ')}</Text>
      </View>
      {def.notes ? <Text numberOfLines={2} style={logicalStyle([styles.body, { color: colors.mutedForeground }])}>{def.notes}</Text> : null}

      {confirming ? (
        <View style={logicalStyle([styles.inlineBox, { backgroundColor: colors.muted }])}>
          <Text style={logicalStyle([styles.body, { color: colors.foreground }])}>{tx('حذف «')}{recipe.name}{tx('»؟ ما سجلته سابقًا في يومياتك يبقى كما هو.')}</Text>
          <View style={logicalStyle(styles.row)}>
            <Pressable accessibilityRole="button" testID={`confirm-delete-recipe-${recipe.id}`} onPress={onDelete} style={logicalStyle([styles.dangerBtn, { backgroundColor: colors.destructive }])}>
              <Text style={logicalStyle([styles.newBtnText, { color: colors.destructiveForeground }])}>{tx('حذف نهائي')}</Text>
            </Pressable>
            <View style={logicalStyle({ flex: 1 })}>
              <ActionButton title={tx('إلغاء')} secondary onPress={onCancelDelete} testID={`cancel-delete-recipe-${recipe.id}`} />
            </View>
          </View>
        </View>
      ) : panel ? (
        <View style={logicalStyle([styles.inlineBox, { backgroundColor: colors.muted }])}>
          <Text style={logicalStyle([styles.label, { color: colors.foreground }])}>{tx('الوجبة · ')}{panel.date}</Text>
          <View style={logicalStyle(styles.chips)}>
            {MEALS.map((m) => (
              <Chip key={m} label={mealLabel(m)} active={panel.meal === m} onPress={() => onPanelChange({ ...panel, meal: m })} testID={`recipe-meal-${m}`} />
            ))}
          </View>
          <View style={logicalStyle(styles.chips)}>
            <Chip label={tx('بالحصص')} active={panel.mode === 'servings'} onPress={() => onPanelChange({ ...panel, mode: 'servings', amountText: '1' })} testID="recipe-mode-servings" />
            <Chip label={tx('بالجرام')} active={panel.mode === 'grams'} onPress={() => onPanelChange({ ...panel, mode: 'grams', amountText: String(r1(portionGrams)) })} testID="recipe-mode-grams" />
          </View>
          <Field
            label={panel.mode === 'servings' ? tx('عدد الحصص') : tx('الوزن (غ)')}
            value={panel.amountText}
            onChangeText={(t) => onPanelChange({ ...panel, amountText: t })}
            keyboardType="decimal-pad"
            testID="recipe-add-amount"
            error={addError}
            hint={grams > 0 ? tx('{0} غ · {1} سعرة', r1(grams), Math.round((recipe.calories * grams) / 100)) : undefined}
          />
          <View style={logicalStyle(styles.row)}>
            <View style={logicalStyle({ flex: 1 })}>
              <ActionButton title={tx('سجّل في اليوميات')} onPress={onCommitAdd} testID={`confirm-add-recipe-${recipe.id}`} />
            </View>
            <View style={logicalStyle({ flex: 1 })}>
              <ActionButton title={tx('إلغاء')} secondary onPress={() => onPanelChange(null)} testID="cancel-add-recipe" />
            </View>
          </View>
        </View>
      ) : (
        <View style={logicalStyle(styles.row)}>
          <View style={logicalStyle({ flex: 1 })}>
            <ActionButton title={tx('سجّل')} icon={<Feather name="plus" size={16} color={colors.primaryForeground} />} onPress={onOpenAdd} testID={`add-recipe-${recipe.id}`} />
          </View>
          <IconBtn icon="edit-2" label={tx('تعديل')} onPress={onEdit} testID={`edit-recipe-${recipe.id}`} />
          <IconBtn icon="trash-2" label={tx('حذف')} onPress={onAskDelete} testID={`delete-recipe-${recipe.id}`} danger />
        </View>
      )}
    </Card>
  );
}
