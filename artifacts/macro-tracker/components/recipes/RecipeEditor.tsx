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
  const colors = useColors();
  const [domainError, setDomainError] = useState('');
  const onChange = (next: Form) => { setDomainError(''); onChangeRaw(next); };
  const [pickerOpen, setPickerOpen] = useState(form.ingredients.length === 0);

  const servings = parseDecimalInRange(form.servingsText, 1, MAX_PORTIONS);
  const servingsInt = servings !== null && Number.isInteger(servings) ? servings : null;
  const yieldGrams = parseDecimalInRange(form.yieldText, 1, MAX_AMOUNT);
  const parsedIngredients = form.ingredients.map((i) => ({ ...i, amount: parseDecimalInRange(i.amountText, 0.1, MAX_AMOUNT) }));
  const ingredientsValid = parsedIngredients.length > 0 && parsedIngredients.every((i) => i.amount !== null);

  const preview = useMemo(() => {
    if (!ingredientsValid || servingsInt === null || yieldGrams === null) return null;
    try {
      const list: RecipeIngredient[] = parsedIngredients.map((i) => ({ id: i.id, food: i.food, amount: i.amount as number }));
      return calculateRecipe(list, servingsInt, yieldGrams);
    } catch {
      return null;
    }
  }, [ingredientsValid, servingsInt, yieldGrams, parsedIngredients]);

  const errors = {
    name: !form.name.trim() ? 'اكتب اسم الوصفة.' : '',
    servings: servingsInt === null ? 'عدد الحصص رقم صحيح من 1 إلى 1000.' : '',
    yield: yieldGrams === null ? 'أدخل وزن الطبخة النهائي بالجرام (1 إلى 100000).' : '',
    ingredients: form.ingredients.length === 0 ? 'أضف مكونًا واحدًا على الأقل.' : form.ingredients.length > MAX_INGREDIENTS ? 'الحد 100 مكون.' : '',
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
    if (errors.name || errors.servings || errors.yield || errors.ingredients || !ingredientsValid || !preview || servingsInt === null || yieldGrams === null) return;
    try {
      const recipe = makeRecipeFood(form.editingId ?? newId('recipe'), form.name.trim(), {
        ingredients: parsedIngredients.map((i) => ({ id: i.id, food: i.food, amount: i.amount as number })),
        servings: servingsInt,
        yieldGrams,
        notes: form.notes.trim(),
      });
      onSave(recipe);
    } catch (err) {
      setDomainError(err instanceof Error && err.message ? err.message : 'تعذر حفظ الوصفة. راجع القيم وحاول مرة أخرى.');
    }
  };

  return (
    <>
      <Card style={styles.formCard}>
        <Field label="اسم الوصفة" value={form.name} onChangeText={(name) => onChange({ ...form, name })} placeholder="مثال: كبسة البيت" testID="recipe-name" maxLength={120} error={show('name')} />
        <Field label="ملاحظات (اختياري)" value={form.notes} onChangeText={(notes) => onChange({ ...form, notes })} multiline maxLength={2000} testID="recipe-notes" style={{ minHeight: 76, paddingTop: 12, textAlignVertical: 'top' }} />
      </Card>

      <View style={styles.sectionHead}>
        <SectionTitle>المكونات</SectionTitle>
        <Text style={[styles.meta, { color: colors.mutedForeground }]}>{form.ingredients.length}</Text>
      </View>
      {submitted && errors.ingredients ? <Text style={[styles.err, { color: colors.destructive }]}>{errors.ingredients}</Text> : null}

      {parsedIngredients.map((ing) => {
        const unit = foodAmountUnit(ing.food);
        const bad = (submitted || ing.amountText !== '') && ing.amount === null;
        return (
          <Card key={ing.id} style={styles.ingCard}>
            <View style={styles.ingHead}>
              <View style={{ flex: 1, alignItems: 'flex-end', gap: 2 }}>
                <Text numberOfLines={2} style={[styles.ingName, { color: colors.foreground }]}>{ing.food.name}</Text>
                <Text style={[styles.meta, { color: colors.mutedForeground }]}>
                  {ing.food.calories} سعرة لكل 100 {unit} · {ing.food.source === 'manual' ? 'إدخال يدوي' : 'Open Food Facts'}
                  {ing.food.nutritionIsApproximate ? ' · تقريبي' : ''}
                </Text>
              </View>
              <IconBtn icon="x" label={`إزالة ${ing.food.name}`} onPress={() => removeIngredient(ing.id)} testID={`remove-ingredient-${ing.id}`} />
            </View>
            <View style={styles.amountRow}>
              <TextInput
                value={ing.amountText}
                onChangeText={(t) => setIngredient(ing.id, t)}
                keyboardType="decimal-pad"
                placeholder="الكمية"
                placeholderTextColor={colors.mutedForeground}
                testID={`ingredient-amount-${ing.id}`}
                style={[styles.amountInput, { color: colors.foreground, backgroundColor: colors.background, borderColor: bad ? colors.destructive : colors.input }]}
              />
              <Text style={[styles.unit, { color: colors.foreground }]}>{unit}</Text>
              {ing.amount !== null ? (
                <Text style={[styles.meta, { color: colors.mutedForeground, flex: 1, textAlign: 'left' }]}>{Math.round((ing.food.calories * ing.amount) / 100)} سعرة</Text>
              ) : <View style={{ flex: 1 }} />}
            </View>
            {bad ? <Text style={[styles.err, { color: colors.destructive }]}>أدخل كمية بال{unit === 'مل' ? 'مليلتر' : 'جرام'} من 0.1 إلى 100000.</Text> : null}
          </Card>
        );
      })}

      {form.ingredients.length >= MAX_INGREDIENTS ? null : pickerOpen ? (
        <IngredientPicker pickFrom={pickFrom} onPick={addIngredient} onClose={form.ingredients.length ? () => setPickerOpen(false) : undefined} />
      ) : (
        <ActionButton title="أضف مكونًا" secondary icon={<Feather name="plus" size={17} color={colors.secondaryForeground} />} onPress={() => setPickerOpen(true)} testID="open-ingredient-picker" />
      )}

      <Card style={styles.formCard}>
        <SectionTitle>الحصص والوزن النهائي</SectionTitle>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Field label="عدد الحصص" value={form.servingsText} onChangeText={(servingsText) => onChange({ ...form, servingsText })} keyboardType="number-pad" testID="recipe-servings" error={show('servings')} />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="وزن الطبخة بعد الطبخ (غ)" value={form.yieldText} onChangeText={(yieldText) => onChange({ ...form, yieldText })} keyboardType="decimal-pad" testID="recipe-yield" error={show('yield')} />
          </View>
        </View>
        <Text style={[styles.meta, { color: colors.mutedForeground }]}>
          الوزن النهائي مطلوب: زن الطبخة بعد الطبخ بدون القدر. الطبخ يغيّر الوزن بالتبخر أو امتصاص الماء، والمكونات قد تكون بالغرام والمليلتر معًا، لذا لا نجمعها تلقائيًا. نقسم هذا الوزن على عدد الحصص لنعرف وزن الحصة الواحدة.
        </Text>
      </Card>

      <Card style={styles.formCard}>
        <SectionTitle>القيم الغذائية</SectionTitle>
        {preview ? (
          <>
            <NutritionRow title="الطبخة كاملة" n={preview.totals} />
            <NutritionRow title="الحصة الواحدة" n={preview.perServing} />
            <NutritionRow title="لكل 100 غ" n={preview.per100} />
          </>
        ) : (
          <Text style={[styles.body, { color: colors.mutedForeground }]}>أكمل المكونات وكمياتها وعدد الحصص والوزن النهائي لتظهر الحسبة.</Text>
        )}
      </Card>

      {domainError ? <Text testID="recipe-domain-error" style={[styles.err, { color: colors.destructive }]}>{domainError}</Text> : null}
      <ActionButton title={form.editingId ? 'احفظ التعديلات' : 'احفظ الوصفة'} icon={<Feather name="check" size={17} color={colors.primaryForeground} />} onPress={save} testID="save-recipe" />
      <ActionButton title="إلغاء" secondary onPress={onCancel} testID="cancel-recipe" />
      <Text style={[styles.meta, { color: colors.mutedForeground, textAlign: 'center' }]}>حفظ الوصفة لا يضيف شيئًا ليومياتك.</Text>
    </>
  );
}
