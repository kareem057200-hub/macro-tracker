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
    <Card style={styles.recipeCard}>
      <View style={styles.recipeHead}>
        <View style={{ flex: 1, alignItems: 'flex-end', gap: 3 }}>
          <Text style={[styles.recipeName, { color: colors.foreground }]}>{recipe.name}</Text>
          <Text style={[styles.meta, { color: colors.mutedForeground }]}>
            {def.ingredients.length} مكونات · {def.servings} حصص · {r1(portionGrams)} غ للحصة
          </Text>
        </View>
        <View style={[styles.kcalPill, { backgroundColor: colors.accent }]}>
          <Text style={[styles.kcalNum, { color: colors.accentForeground }]}>{Math.round(perServing.calories)}</Text>
          <Text style={[styles.kcalLbl, { color: colors.accentForeground }]}>سعرة/حصة</Text>
        </View>
      </View>
      <View style={styles.macroLine}>
        <Text style={[styles.macroTxt, { color: colors.protein }]}>بروتين {r1(perServing.protein)} غ</Text>
        <Text style={[styles.macroTxt, { color: colors.carbs }]}>كارب {r1(perServing.carbs)} غ</Text>
        <Text style={[styles.macroTxt, { color: colors.fat }]}>دهون {r1(perServing.fat)} غ</Text>
      </View>
      {def.notes ? <Text numberOfLines={2} style={[styles.body, { color: colors.mutedForeground }]}>{def.notes}</Text> : null}

      {confirming ? (
        <View style={[styles.inlineBox, { backgroundColor: colors.muted }]}>
          <Text style={[styles.body, { color: colors.foreground }]}>حذف «{recipe.name}»؟ ما سجلته سابقًا في يومياتك يبقى كما هو.</Text>
          <View style={styles.row}>
            <Pressable accessibilityRole="button" testID={`confirm-delete-recipe-${recipe.id}`} onPress={onDelete} style={[styles.dangerBtn, { backgroundColor: colors.destructive }]}>
              <Text style={[styles.newBtnText, { color: colors.destructiveForeground }]}>حذف نهائي</Text>
            </Pressable>
            <View style={{ flex: 1 }}>
              <ActionButton title="إلغاء" secondary onPress={onCancelDelete} testID={`cancel-delete-recipe-${recipe.id}`} />
            </View>
          </View>
        </View>
      ) : panel ? (
        <View style={[styles.inlineBox, { backgroundColor: colors.muted }]}>
          <Text style={[styles.label, { color: colors.foreground }]}>الوجبة · {panel.date}</Text>
          <View style={styles.chips}>
            {MEALS.map((m) => (
              <Chip key={m} label={m} active={panel.meal === m} onPress={() => onPanelChange({ ...panel, meal: m })} testID={`recipe-meal-${m}`} />
            ))}
          </View>
          <View style={styles.chips}>
            <Chip label="بالحصص" active={panel.mode === 'servings'} onPress={() => onPanelChange({ ...panel, mode: 'servings', amountText: '1' })} testID="recipe-mode-servings" />
            <Chip label="بالجرام" active={panel.mode === 'grams'} onPress={() => onPanelChange({ ...panel, mode: 'grams', amountText: String(r1(portionGrams)) })} testID="recipe-mode-grams" />
          </View>
          <Field
            label={panel.mode === 'servings' ? 'عدد الحصص' : 'الوزن (غ)'}
            value={panel.amountText}
            onChangeText={(t) => onPanelChange({ ...panel, amountText: t })}
            keyboardType="decimal-pad"
            testID="recipe-add-amount"
            error={addError}
            hint={grams > 0 ? `${r1(grams)} غ · ${Math.round((recipe.calories * grams) / 100)} سعرة` : undefined}
          />
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <ActionButton title="سجّل في اليوميات" onPress={onCommitAdd} testID={`confirm-add-recipe-${recipe.id}`} />
            </View>
            <View style={{ flex: 1 }}>
              <ActionButton title="إلغاء" secondary onPress={() => onPanelChange(null)} testID="cancel-add-recipe" />
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <ActionButton title="سجّل" icon={<Feather name="plus" size={16} color={colors.primaryForeground} />} onPress={onOpenAdd} testID={`add-recipe-${recipe.id}`} />
          </View>
          <IconBtn icon="edit-2" label="تعديل" onPress={onEdit} testID={`edit-recipe-${recipe.id}`} />
          <IconBtn icon="trash-2" label="حذف" onPress={onAskDelete} testID={`delete-recipe-${recipe.id}`} danger />
        </View>
      )}
    </Card>
  );
}
