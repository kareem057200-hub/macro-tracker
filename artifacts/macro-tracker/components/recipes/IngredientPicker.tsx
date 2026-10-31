import { Feather } from '@/components/SafeFeather';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { ActionButton, Card, Field } from '@/components/MacroUI';
import { useColors } from '@/hooks/useColors';
import { foodAmountUnit, searchFoods, type FoodProduct, type FoodSearchProduct } from '@/lib/foods';
import { isRecipeFood } from '@/lib/recipes';
import { parseDecimalInRange } from '@/lib/number-input';
import { normalizeNutritionLabel } from '@/lib/nutrition-label';
import { Chip, IconBtn, isComplete, newId, r1, styles, type PickerTab } from './shared';

export function IngredientPicker({
  pickFrom, onPick, onClose,
}: {
  pickFrom: { customFoods: FoodProduct[]; productLibrary: FoodSearchProduct[]; entries: { food: FoodProduct }[] };
  onPick: (food: FoodProduct) => void;
  onClose?: () => void;
}) {
  const colors = useColors();
  const [tab, setTab] = useState<PickerTab>('saved');
  const [term, setTerm] = useState('');
  const [results, setResults] = useState<FoodProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState('');
  const reqRef = useRef(0);
  const mountedRef = useRef(true);
  useEffect(() => () => { mountedRef.current = false; reqRef.current += 1; }, []);

  const saved = useMemo(() => {
    const seen = new Set<string>();
    const all: FoodProduct[] = [];
    for (const f of [...pickFrom.customFoods, ...pickFrom.entries.map((e) => e.food), ...pickFrom.productLibrary]) {
      if (!isComplete(f) || isRecipeFood(f)) continue;
      const key = f.barcode || f.id;
      if (seen.has(key)) continue;
      seen.add(key);
      all.push(f);
    }
    return all;
  }, [pickFrom.customFoods, pickFrom.entries, pickFrom.productLibrary]);
  const savedFiltered = useMemo(() => {
    const n = term.trim().toLocaleLowerCase();
    return (n ? saved.filter((f) => `${f.name} ${f.brand}`.toLocaleLowerCase().includes(n)) : saved).slice(0, 30);
  }, [saved, term]);

  const runCatalog = async () => {
    const q = term.trim();
    if (!q) return;
    const id = ++reqRef.current;
    setLoading(true);
    setError('');
    setSearched(q);
    try {
      const page = await searchFoods(q, 1);
      if (!mountedRef.current || id !== reqRef.current) return;
      setResults(page.foods.filter(isComplete));
    } catch (err) {
      if (!mountedRef.current || id !== reqRef.current) return;
      setError(err instanceof Error ? err.message : 'تعذر الوصول للكتالوج.');
    } finally {
      if (mountedRef.current && id === reqRef.current) setLoading(false);
    }
  };

  const list = tab === 'saved' ? savedFiltered : results;

  return (
    <Card style={styles.picker}>
      <View style={styles.sectionHead}>
        <Text style={[styles.label, { color: colors.foreground }]}>اختر مكونًا</Text>
        {onClose ? <IconBtn icon="x" label="إغلاق" onPress={onClose} testID="close-ingredient-picker" /> : null}
      </View>
      <View style={[styles.segment, { backgroundColor: colors.muted }]}>
        {([['saved', 'محفوظاتي'], ['catalog', 'الكتالوج'], ['manual', 'يدوي']] as const).map(([k, l]) => (
          <Pressable key={k} accessibilityRole="button" accessibilityState={{ selected: tab === k }} onPress={() => setTab(k)} testID={`picker-tab-${k}`} style={[styles.segItem, tab === k && { backgroundColor: colors.card }]}>
            <Text style={[styles.segText, { color: tab === k ? colors.foreground : colors.mutedForeground }]}>{l}</Text>
          </Pressable>
        ))}
      </View>

      {tab === 'manual' ? (
        <ManualIngredient onPick={onPick} />
      ) : (
        <>
          <View style={styles.row}>
            <View style={[styles.searchBox, { backgroundColor: colors.background, borderColor: colors.input }]}>
              <Feather name="search" size={17} color={colors.mutedForeground} />
              <TextInput
                value={term}
                onChangeText={setTerm}
                placeholder={tab === 'catalog' ? 'حليب، دقيق، رز...' : 'ابحث في محفوظاتك'}
                placeholderTextColor={colors.mutedForeground}
                returnKeyType="search"
                onSubmitEditing={() => tab === 'catalog' && void runCatalog()}
                testID="ingredient-search"
                style={[styles.searchInput, { color: colors.foreground }]}
              />
            </View>
            {tab === 'catalog' ? (
              <Pressable accessibilityRole="button" accessibilityLabel="ابحث" disabled={!term.trim() || loading} onPress={() => void runCatalog()} testID="ingredient-catalog-search" style={[styles.roundBtn, { backgroundColor: colors.primary, opacity: term.trim() ? 1 : 0.5 }]}>
                {loading ? <ActivityIndicator color={colors.primaryForeground} /> : <Feather name="arrow-left" size={19} color={colors.primaryForeground} />}
              </Pressable>
            ) : null}
          </View>

          {tab === 'catalog' && error ? (
            <View style={{ gap: 8 }}>
              <Text style={[styles.err, { color: colors.destructive }]}>{error}</Text>
              <ActionButton title="إعادة المحاولة" secondary onPress={() => void runCatalog()} testID="retry-ingredient-search" />
            </View>
          ) : null}
          {tab === 'catalog' && loading
            ? [0, 1, 2].map((i) => <View key={i} style={[styles.skeleton, { backgroundColor: colors.muted }]} />)
            : list.map((food) => (
              <Pressable
                key={food.barcode || food.id}
                accessibilityRole="button"
                accessibilityLabel={`أضف ${food.name}`}
                onPress={() => onPick(food)}
                testID={`pick-ingredient-${food.barcode || food.id}`}
                style={({ pressed }) => [styles.pickRow, { borderTopColor: colors.border, opacity: pressed ? 0.6 : 1 }]}
              >
                <Feather name="plus-circle" size={20} color={colors.primary} />
                <View style={{ flex: 1, alignItems: 'flex-end', gap: 2 }}>
                  <Text numberOfLines={1} style={[styles.ingName, { color: colors.foreground }]}>{food.name}</Text>
                  <Text numberOfLines={1} style={[styles.meta, { color: colors.mutedForeground }]}>
                    {food.brand ? `${food.brand} · ` : ''}{food.calories} سعرة / 100 {foodAmountUnit(food)}
                  </Text>
                </View>
              </Pressable>
            ))}
          {!loading && list.length === 0 && !error ? (
            <Text style={[styles.body, { color: colors.mutedForeground, textAlign: 'center' }]}>
              {tab === 'saved'
                ? 'لا منتجات محفوظة مطابقة. جرّب الكتالوج أو الإدخال اليدوي.'
                : searched ? `لا نتائج كاملة القيم لـ «${searched}». جرّب كلمة أخرى أو أدخله يدويًا.` : 'ابحث في Open Food Facts بالعربي أو English.'}
            </Text>
          ) : null}
        </>
      )}
    </Card>
  );
}

function ManualIngredient({ onPick }: { onPick: (food: FoodProduct) => void }) {
  const colors = useColors();
  const [name, setName] = useState('');
  const [basis, setBasis] = useState<'100g' | '100ml'>('100g');
  const [refText, setRefText] = useState('100');
  const [vals, setVals] = useState({ calories: '', protein: '', carbs: '', fat: '' });
  const [tried, setTried] = useState(false);
  const unit = basis === '100ml' ? 'مل' : 'غ';
  const parsed = {
    calories: parseDecimalInRange(vals.calories, 0, 1200000),
    protein: parseDecimalInRange(vals.protein, 0, 100000),
    carbs: parseDecimalInRange(vals.carbs, 0, 100000),
    fat: parseDecimalInRange(vals.fat, 0, 100000),
  };
  const ref = parseDecimalInRange(refText, 0.000001, 100000);
  const err = (k: keyof typeof vals) => ((tried || vals[k] !== '') && parsed[k] === null ? 'أدخل رقمًا غير سالب.' : '');
  const refErr = (tried || refText !== '') && ref === null ? `أدخل كمية أكبر من صفر (${unit}).` : '';
  const nameErr = tried && !name.trim() ? 'اكتب اسم المكون.' : '';
  const allParsed = ref !== null && Object.values(parsed).every((v) => v !== null);
  let normalized: { calories: number; protein: number; carbs: number; fat: number } | null = null;
  let normErr = '';
  if (allParsed) {
    try {
      normalized = normalizeNutritionLabel(parsed as { calories: number; protein: number; carbs: number; fat: number }, ref as number);
    } catch (e) {
      normErr = e instanceof Error && e.message ? e.message : 'القيم لا تتناسب مع الكمية المحددة.';
    }
  }

  const pickedRef = useRef(false);
  const submit = () => {
    if (pickedRef.current) return;
    setTried(true);
    if (!name.trim() || !normalized) return;
    pickedRef.current = true;
    try {
      onPick({
        id: newId('manual'),
        name: name.trim(),
        brand: '',
        ...normalized,
        nutritionBasis: basis,
        nutritionComplete: true,
        source: 'manual',
      });
    } catch {
      pickedRef.current = false;
    }
  };

  return (
    <View style={{ gap: 12 }}>
      <Text style={[styles.meta, { color: colors.mutedForeground }]}>انقل القيم كما في الملصق لأي كمية مكتوبة عليه. لا نقترح أرقامًا من عندنا.</Text>
      <Field label="اسم المكون" value={name} onChangeText={setName} testID="manual-ingredient-name" error={nameErr} />
      <View style={styles.chips}>
        <Chip label="بالغرام" active={basis === '100g'} onPress={() => setBasis('100g')} testID="manual-basis-g" />
        <Chip label="بالملليلتر" active={basis === '100ml'} onPress={() => setBasis('100ml')} testID="manual-basis-ml" />
      </View>
      <Field label={`هذه القيم تخص كمية (${unit})`} value={refText} onChangeText={setRefText} keyboardType="decimal-pad" testID="manual-reference-amount" error={refErr} />
      <Text style={[styles.label, { color: colors.foreground }]}>القيم للكمية المحددة</Text>
      <View style={styles.row}>
        <View style={{ flex: 1 }}><Field label="سعرات" value={vals.calories} onChangeText={(t) => setVals({ ...vals, calories: t })} keyboardType="decimal-pad" testID="manual-calories" error={err('calories')} /></View>
        <View style={{ flex: 1 }}><Field label="بروتين (غ)" value={vals.protein} onChangeText={(t) => setVals({ ...vals, protein: t })} keyboardType="decimal-pad" testID="manual-protein" error={err('protein')} /></View>
      </View>
      <View style={styles.row}>
        <View style={{ flex: 1 }}><Field label="كارب (غ)" value={vals.carbs} onChangeText={(t) => setVals({ ...vals, carbs: t })} keyboardType="decimal-pad" testID="manual-carbs" error={err('carbs')} /></View>
        <View style={{ flex: 1 }}><Field label="دهون (غ)" value={vals.fat} onChangeText={(t) => setVals({ ...vals, fat: t })} keyboardType="decimal-pad" testID="manual-fat" error={err('fat')} /></View>
      </View>
      {normalized ? (
        <Text testID="manual-ingredient-preview" style={[styles.meta, { color: colors.primary }]}>
          لكل 100 {unit}: {r1(normalized.calories)} سعرة · بروتين {r1(normalized.protein)}غ · كارب {r1(normalized.carbs)}غ · دهون {r1(normalized.fat)}غ
        </Text>
      ) : normErr ? (
        <Text style={[styles.err, { color: colors.destructive }]}>{normErr}</Text>
      ) : null}
      <ActionButton title="أضف المكون" onPress={submit} testID="manual-ingredient-add" />
    </View>
  );
}
