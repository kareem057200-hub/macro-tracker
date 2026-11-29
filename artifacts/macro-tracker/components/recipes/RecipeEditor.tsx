'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import { useUnsavedWork } from '@/lib/app-updates';
import { Feather } from '@/components/SafeFeather';
import * as Haptics from 'expo-haptics';
import React, { useMemo, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { ActionButton, Card, Field, SectionTitle } from '@/components/MacroUI';
import { useColors } from '@/hooks/useColors';
import { foodAmountUnit, type FoodProduct, type FoodSearchProduct } from '@/lib/foods';
import { calculateRecipe, makeRecipeFood, type RecipeFood, type RecipeIngredient } from '@/lib/recipes';
import { parseDecimalInRange } from '@/lib/number-input';
import { IngredientPicker } from './IngredientPicker';
import { IconBtn, MAX_AMOUNT, MAX_INGREDIENTS, MAX_PORTIONS, NutritionRow, newId, styles, type Form } from './shared';

export function RecipeEditor({
  form, submitted, onChange: onChangeRaw, onSubmitAttempt, onSave, onCancel, pickFrom,
}: {
  form: Form;
  submitted: boolean;
  onChange: (f: Form) => void;
  onSubmitAttempt: () => void;
  onSave: (r: RecipeFood) => void;
  onCancel: () => void;
  pickFrom: { customFoods: FoodProduct[]; productLibrary: FoodSearchProduct[]; entries: { food: FoodProduct }[] };
}) {
  useUiLanguage();
  const colors = useColors();
  const [domainError, setDomainError] = useState('');
  const onChange = (next: Form) => { setDomainError(''); onChangeRaw(next); };
  const [pickerOpen, setPickerOpen] = useState(form.ingredients.length === 0);
  useUnsavedWork('recipe-editor', true); // mounted only while a recipe is being edited

  const servings = parseDecimalInRange(form.servingsText, 1, MAX_PORTIONS);
  const servingsInt = servings !== null && Number.isInteger(servings) ? servings : null;
  const yieldGrams = parseDecimalInRange(form.yieldText, 1, MAX_AMOUNT);
  const parsedIngredients = form.ingredients.map((i) => ({ ...i, amount: parseDecimalInRange(i.amountText, 0.1, MAX_AMOUNT) }));
  const ingredientsValid = parsedIngredients.length > 0 && parsedIngredients.every((i) => i.amount !== null);

  const previewResult = useMemo(() => {
    if (!ingredientsValid || servingsInt === null || yieldGrams === null) return { preview: null, error: '' };
    try {
      const list: RecipeIngredient[] = parsedIngredients.map((i) => ({ id: i.id, food: i.food, amount: i.amount as number }));
      return { preview: calculateRecipe(list, servingsInt, yieldGrams), error: '' };
    } catch (error) {
      return {
        preview: null,
        error: error instanceof Error ? error.message : tx('تعذر حساب الوصفة. راجع المكونات والوزن النهائي.'),
      };
    }
  }, [ingredientsValid, servingsInt, yieldGrams, parsedIngredients]);
  const preview = previewResult.preview;

  const errors = {
    name: !form.name.trim() ? tx('اكتب اسم الوصفة.') : '',
    servings: servingsInt === null ? tx('عدد الحصص رقم صحيح من 1 إلى 1000.') : '',
    yield: yieldGrams === null ? tx('أدخل وزن الطبخة النهائي بالجرام (1 إلى 100000).') : '',
    ingredients: form.ingredients.length === 0 ? tx('أضف مكونًا واحدًا على الأقل.') : form.ingredients.length > MAX_INGREDIENTS ? tx('الحد 100 مكون.') : '',
  };
  const show = (k: keyof typeof errors) => (submitted || (k !== 'ingredients' && form[k === 'name' ? 'name' : k === 'servings' ? 'servingsText' : 'yieldText'] !== '') ? errors[k] : '');

  const setIngredient = (id: string, amountText: string) =>
    onChange({ ...form, ingredients: form.ingredients.map((i) => (i.id === id ? { ...i, amountText } : i)) });
  const removeIngredient = (id: string) => onChange({ ...form, ingredients: form.ingredients.filter((i) => i.id !== id) });
  const addIngredient = (food: FoodProduct) => {
    onChange({ ...form, ingredients: [...form.ingredients, { id: newId('ing'), food, amountText: '' }] });
    setPickerOpen(false);
    Haptics.selectionAsync().catch(() => {});
  };

  const save = () => {
    onSubmitAttempt();
    setDomainError('');
    const fieldError = errors.name || errors.servings || errors.yield || errors.ingredients;
    if (fieldError) {
      setDomainError(fieldError);
      return;
    }
    if (!ingredientsValid || servingsInt === null || yieldGrams === null) {
      setDomainError(tx('تعذر حفظ الوصفة. راجع القيم وحاول مرة أخرى.'));
      return;
    }
    if (!preview) {
      setDomainError(previewResult.error || tx('تعذر حفظ الوصفة. راجع القيم وحاول مرة أخرى.'));
      return;
    }
    try {
      const recipe = makeRecipeFood(form.editingId ?? newId('recipe'), form.name.trim(), {
        ingredients: parsedIngredients.map((i) => ({ id: i.id, food: i.food, amount: i.amount as number })),
        servings: servingsInt,
        yieldGrams,
        notes: form.notes.trim(),
      });
      onSave(recipe);
    } catch (err) {
      setDomainError(err instanceof Error && err.message ? err.message : tx('تعذر حفظ الوصفة. راجع القيم وحاول مرة أخرى.'));
    }
  };

  return (
    <>
      <Card style={logicalStyle(styles.formCard)}>
        <Field label={tx('اسم الوصفة')} value={form.name} onChangeText={(name) => onChange({ ...form, name })} placeholder={tx('مثال: كبسة البيت')} testID="recipe-name" maxLength={120} error={show('name')} />
        <Field label={tx('ملاحظات (اختياري)')} value={form.notes} onChangeText={(notes) => onChange({ ...form, notes })} multiline maxLength={2000} testID="recipe-notes" style={logicalStyle({ minHeight: 76, paddingTop: 12, textAlignVertical: 'top' })} />
      </Card>

      <View style={logicalStyle(styles.sectionHead)}>
        <SectionTitle>{tx('المكونات')}</SectionTitle>
        <Text style={logicalStyle([styles.meta, { color: colors.mutedForeground }])}>{form.ingredients.length}</Text>
      </View>
      {submitted && errors.ingredients ? <Text style={logicalStyle([styles.err, { color: colors.destructive }])}>{errors.ingredients}</Text> : null}

      {parsedIngredients.map((ing) => {
        const unit = foodAmountUnit(ing.food);
        const bad = (submitted || ing.amountText !== '') && ing.amount === null;
        return (
          <Card key={ing.id} style={logicalStyle(styles.ingCard)}>
            <View style={logicalStyle(styles.ingHead)}>
              <View style={logicalStyle({ flex: 1, alignItems: 'flex-end', gap: 2 })}>
                <Text numberOfLines={2} style={logicalStyle([styles.ingName, { color: colors.foreground }])}>{ing.food.name}</Text>
                <Text style={logicalStyle([styles.meta, { color: colors.mutedForeground }])}>
                  {ing.food.calories} {tx(' سعرة لكل 100 ')}{unit} · {ing.food.source === 'manual' ? tx('إدخال يدوي') : 'Open Food Facts'}
                  {ing.food.nutritionIsApproximate ? tx(' · تقريبي') : ''}
                </Text>
              </View>
              <IconBtn icon="x" label={tx('إزالة {0}', ing.food.name)} onPress={() => removeIngredient(ing.id)} testID={`remove-ingredient-${ing.id}`} />
            </View>
            <View style={logicalStyle(styles.amountRow)}>
              <TextInput
                value={ing.amountText}
                onChangeText={(t) => setIngredient(ing.id, t)}
                keyboardType="decimal-pad"
                placeholder={tx('الكمية')}
                placeholderTextColor={colors.mutedForeground}
                testID={`ingredient-amount-${ing.id}`}
                style={logicalStyle([styles.amountInput, { color: colors.foreground, backgroundColor: colors.background, borderColor: bad ? colors.destructive : colors.input }])}
              />
              <Text style={logicalStyle([styles.unit, { color: colors.foreground }])}>{unit}</Text>
              {ing.amount !== null ? (
                <Text style={logicalStyle([styles.meta, { color: colors.mutedForeground, flex: 1, textAlign: 'left' }])}>{Math.round((ing.food.calories * ing.amount) / 100)} {tx(' سعرة')}</Text>
              ) : <View style={logicalStyle({ flex: 1 })} />}
            </View>
            {bad ? <Text style={logicalStyle([styles.err, { color: colors.destructive }])}>{tx('أدخل كمية بال')}{unit === 'مل' ? tx('مليلتر') : tx('جرام')} {tx(' من 0.1 إلى 100000.')}</Text> : null}
          </Card>
        );
      })}

      {form.ingredients.length >= MAX_INGREDIENTS ? null : pickerOpen ? (
        <IngredientPicker pickFrom={pickFrom} onPick={addIngredient} onClose={form.ingredients.length ? () => setPickerOpen(false) : undefined} />
      ) : (
        <ActionButton title={tx('أضف مكونًا')} secondary icon={<Feather name="plus" size={17} color={colors.secondaryForeground} />} onPress={() => setPickerOpen(true)} testID="open-ingredient-picker" />
      )}

      <Card style={logicalStyle(styles.formCard)}>
        <SectionTitle>{tx('الحصص والوزن النهائي')}</SectionTitle>
        <View style={logicalStyle(styles.row)}>
          <View style={logicalStyle({ flex: 1 })}>
            <Field label={tx('عدد الحصص')} value={form.servingsText} onChangeText={(servingsText) => onChange({ ...form, servingsText })} keyboardType="number-pad" testID="recipe-servings" error={show('servings')} />
          </View>
          <View style={logicalStyle({ flex: 1 })}>
            <Field label={tx('وزن الطبخة بعد الطبخ (غ)')} value={form.yieldText} onChangeText={(yieldText) => onChange({ ...form, yieldText })} keyboardType="decimal-pad" testID="recipe-yield" error={show('yield')} />
          </View>
        </View>
        <Text style={logicalStyle([styles.meta, { color: colors.mutedForeground }])}>
          {tx('الوزن النهائي مطلوب: زن الطبخة بعد الطبخ بدون القدر. الطبخ يغيّر الوزن بالتبخر أو امتصاص الماء، والمكونات قد تكون بالغرام والمليلتر معًا، لذا لا نجمعها تلقائيًا. نقسم هذا الوزن على عدد الحصص لنعرف وزن الحصة الواحدة.')}</Text>
      </Card>

      <Card style={logicalStyle(styles.formCard)}>
        <SectionTitle>{tx('القيم الغذائية')}</SectionTitle>
        {preview ? (
          <>
            <NutritionRow title={tx('الطبخة كاملة')} n={preview.totals} />
            <NutritionRow title={tx('الحصة الواحدة')} n={preview.perServing} />
            <NutritionRow title={tx('لكل 100 غ')} n={preview.per100} />
          </>
        ) : (
          <Text
            testID="recipe-preview-error"
            style={logicalStyle([styles.body, { color: previewResult.error ? colors.destructive : colors.mutedForeground }])}
          >
            {previewResult.error || tx('أكمل المكونات وكمياتها وعدد الحصص والوزن النهائي لتظهر الحسبة.')}
          </Text>
        )}
      </Card>

      {domainError ? <Text testID="recipe-domain-error" style={logicalStyle([styles.err, { color: colors.destructive }])}>{domainError}</Text> : null}
      <ActionButton title={form.editingId ? tx('احفظ التعديلات') : tx('احفظ الوصفة')} icon={<Feather name="check" size={17} color={colors.primaryForeground} />} onPress={save} testID="save-recipe" />
      <ActionButton title={tx('إلغاء')} secondary onPress={onCancel} testID="cancel-recipe" />
      <Text style={logicalStyle([styles.meta, { color: colors.mutedForeground, textAlign: 'center' }])}>{tx('حفظ الوصفة لا يضيف شيئًا ليومياتك.')}</Text>
    </>
  );
}
