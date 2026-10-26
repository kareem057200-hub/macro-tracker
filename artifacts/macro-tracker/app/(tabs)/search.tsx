import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ActionButton, Card, Field, Heading, Page, SectionTitle, SmallTag } from '@/components/MacroUI';
import { useMacro, type MealName } from '@/context/MacroContext';
import { getFoodByBarcode, searchFoods, type FoodProduct } from '@/lib/foods';
import { useColors } from '@/hooks/useColors';

const MEALS: MealName[] = ['الفطور', 'الغداء', 'العشاء', 'وجبة خفيفة'];
const OPEN_FOOD_FACTS_URL = 'https://sa-en.openfoodfacts.org/data';
const ODBL_URL = 'https://opendatacommons.org/licenses/odbl/1.0/';

function foodSourceLabel(food: FoodProduct): string {
  if (food.source === 'manual') return 'إدخال يدوي';
  return food.marketCountry === 'Saudi Arabia' ? 'Open Food Facts · السعودية' : 'Open Food Facts';
}

export default function SearchScreen() {
  const colors = useColors();
  const { selectedFood, setSelectedFood, addFood, customFoods } = useMacro();
  const [term, setTerm] = useState('');
  const [results, setResults] = useState<FoodProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [meal, setMeal] = useState<MealName>('الغداء');
  const [grams, setGrams] = useState('100');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!selectedFood?.barcode || selectedFood.source !== 'Open Food Facts') return;
    setResults((current) => [selectedFood, ...current.filter((item) => item.id !== selectedFood.id)]);
  }, [selectedFood]);

  useEffect(() => {
    if (customFoods.length > 0 && results.length === 0) setResults(customFoods);
  }, [customFoods, results.length]);

  const runSearch = async (query = term) => {
    const cleaned = query.trim();
    if (!cleaned) return;
    setLoading(true);
    setError('');
    setNotice('');
    const localMatches = customFoods.filter((food) =>
      `${food.name} ${food.brand} ${food.barcode ?? ''}`.toLocaleLowerCase().includes(cleaned.toLocaleLowerCase()),
    );
    try {
      const found = /^\d{8,14}$/.test(cleaned)
        ? await getFoodByBarcode(cleaned).then((item) => (item ? [item] : []))
        : await searchFoods(cleaned);
      const combined = [...localMatches, ...found.filter((item) => !localMatches.some((local) => local.id === item.id))];
      setResults(combined);
      if (combined.length === 0) setNotice('ما لقينا المنتج. جرّب اسمًا آخر أو أضفه يدويًا.');
    } catch (err) {
      setResults(localMatches);
      if (localMatches.length === 0) setError(err instanceof Error ? err.message : 'حدث خطأ أثناء البحث. حاول مرة أخرى.');
      else setNotice('تعذر الاتصال بالكتالوج الآن؛ تظهر منتجاتك المحفوظة على الجهاز.');
    } finally {
      setLoading(false);
    }
  };

  const choose = (food: FoodProduct) => {
    setSelectedFood(food);
    setNotice('');
    Haptics.selectionAsync();
  };

  const addSelected = () => {
    const amount = Number(grams);
    if (!selectedFood || !Number.isFinite(amount) || amount <= 0) {
      setNotice('أدخل كمية صحيحة بالجرام.');
      return;
    }
    addFood(selectedFood, meal, amount);
    setSelectedFood(null);
    setNotice('تمت إضافة المنتج إلى سجل اليوم.');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  return (
    <Page>
      <Heading title="ابحث عن منتج" subtitle="ابحث بالاسم أو امسح الباركود" />
      <View style={styles.searchRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="مسح باركود"
          testID="open-scanner"
          onPress={() => router.push('/scan')}
          style={({ pressed }) => [styles.scanButton, { backgroundColor: colors.accent, opacity: pressed ? 0.75 : 1 }]}
        >
          <Feather name="camera" size={20} color={colors.accentForeground} />
        </Pressable>
        <View style={styles.searchField}>
          <Field
            label="اسم المنتج أو الباركود"
            value={term}
            onChangeText={setTerm}
            placeholder="مثال: حليب، زبادي، شوفان"
            returnKeyType="search"
            onSubmitEditing={() => runSearch()}
            autoCapitalize="none"
            testID="food-search-input"
          />
        </View>
      </View>
      <ActionButton
        title="ابحث في مكتبة المنتجات"
        onPress={() => runSearch()}
        icon={<Feather name="search" size={17} color={colors.primaryForeground} />}
        loading={loading}
        disabled={!term.trim()}
        testID="search-foods"
      />
      <View style={styles.quickLinks}>
        <Pressable style={styles.quickLink} onPress={() => router.push('/scan')}>
          <Text style={[styles.quickLinkText, { color: colors.primary }]}>مسح بالكاميرا</Text>
          <Feather name="camera" size={14} color={colors.primary} />
        </Pressable>
        <Pressable style={styles.quickLink} onPress={() => router.push('/manual-food')}>
          <Text style={[styles.quickLinkText, { color: colors.primary }]}>إضافة منتج يدوي</Text>
          <Feather name="edit-3" size={14} color={colors.primary} />
        </Pressable>
      </View>
      {loading ? (
        <View style={styles.loading}><ActivityIndicator color={colors.primary} /><Text style={{ color: colors.mutedForeground }}>جاري البحث في قاعدة المنتجات...</Text></View>
      ) : null}
      {error ? (
        <Card style={styles.messageCard}>
          <Text style={[styles.message, { color: colors.destructive }]}>{error}</Text>
          <ActionButton title="إعادة المحاولة" secondary onPress={() => runSearch()} />
        </Card>
      ) : null}
      {notice ? <Text style={[styles.notice, { color: colors.mutedForeground }]}>{notice}</Text> : null}
      {results.length > 0 ? (
        <View style={styles.results}>
          <SectionTitle>نتائج البحث</SectionTitle>
          {results.map((food) => (
            <Pressable key={food.id} onPress={() => choose(food)} testID={`food-result-${food.id}`}>
              <Card style={[styles.resultCard, selectedFood?.id === food.id && { borderColor: colors.primary, borderWidth: 2 }]}>
                {food.image ? <Image source={{ uri: food.image }} style={styles.productImage} /> : (
                  <View style={[styles.productImage, styles.productPlaceholder, { backgroundColor: colors.accent }]}>
                    <Feather name="package" size={22} color={colors.accentForeground} />
                  </View>
                )}
                <View style={styles.resultInfo}>
                  <Text numberOfLines={2} style={[styles.productName, { color: colors.foreground }]}>{food.name}</Text>
                  <Text numberOfLines={1} style={[styles.productBrand, { color: colors.mutedForeground }]}>{food.brand || 'منتج غذائي'}</Text>
                  <SmallTag label={foodSourceLabel(food)} active />
                  <Text style={[styles.productMacros, { color: colors.mutedForeground }]}>
                    {food.nutritionIsApproximate ? '≈ ' : ''}
                    {food.calories} سعرة · P {food.protein} · C {food.carbs} · F {food.fat} / 100غ
                  </Text>
                  {food.nutritionIsApproximate ? (
                    <Text style={[styles.approximationNote, { color: colors.mutedForeground }]}>القيم تقريبية حسب بيانات المصدر</Text>
                  ) : null}
                </View>
                <Feather name={selectedFood?.id === food.id ? 'check-circle' : 'plus-circle'} size={21} color={selectedFood?.id === food.id ? colors.primary : colors.mutedForeground} />
              </Card>
            </Pressable>
          ))}
        </View>
      ) : null}
      {selectedFood ? (
        <Card style={[styles.addCard, { borderColor: colors.primary }]}>
          <View style={styles.selectedTitle}>
            <SmallTag label={`المصدر: ${foodSourceLabel(selectedFood)}`} active />
            <Text style={[styles.selectedName, { color: colors.foreground }]}>{selectedFood.name}</Text>
          </View>
          <Field label="الكمية بالجرام" value={grams} onChangeText={setGrams} keyboardType="decimal-pad" placeholder="100" />
          <View style={styles.mealChoice}>
            {MEALS.map((option) => (
              <Pressable key={option} onPress={() => setMeal(option)} testID={`meal-${option}`}>
                <SmallTag label={option} active={meal === option} />
              </Pressable>
            ))}
          </View>
          <ActionButton title="أضف إلى يومي" onPress={addSelected} icon={<Feather name="plus" size={17} color={colors.primaryForeground} />} testID="confirm-add-food" />
        </Card>
      ) : null}
      <Text style={[styles.disclaimer, { color: colors.mutedForeground }]}>
        القيم من مجتمع Open Food Facts وليست اعتمادًا رسميًا؛ راجع الملصق الغذائي. لا نعرض منتجًا ينقصه سعرات أو أحد العناصر الأساسية. القيم لكل 100 غرام.
      </Text>
      <View style={styles.attributionLinks}>
        <Pressable accessibilityRole="link" onPress={() => Linking.openURL(ODBL_URL)}>
          <Text style={[styles.attributionText, { color: colors.primary }]}>ترخيص ODbL</Text>
        </Pressable>
        <Text style={[styles.attributionText, { color: colors.mutedForeground }]}>·</Text>
        <Pressable accessibilityRole="link" onPress={() => Linking.openURL(OPEN_FOOD_FACTS_URL)}>
          <Text style={[styles.attributionText, { color: colors.primary }]}>مصدر البيانات: Open Food Facts</Text>
        </Pressable>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  searchRow: { flexDirection: 'row-reverse', alignItems: 'flex-end', gap: 10 },
  scanButton: { width: 50, height: 50, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  searchField: { flex: 1 },
  quickLinks: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', marginTop: -5 },
  quickLink: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6, paddingVertical: 7 },
  quickLinkText: { fontSize: 12, fontWeight: '700' },
  loading: { flexDirection: 'row-reverse', justifyContent: 'center', alignItems: 'center', gap: 10, paddingVertical: 18 },
  messageCard: { gap: 12 },
  message: { textAlign: 'right', lineHeight: 22 },
  notice: { fontSize: 13, textAlign: 'right', writingDirection: 'rtl', lineHeight: 21 },
  results: { gap: 10 },
  resultCard: { flexDirection: 'row-reverse', alignItems: 'center', gap: 11, padding: 12, borderRadius: 18 },
  productImage: { width: 52, height: 52, borderRadius: 13, resizeMode: 'cover' },
  productPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  resultInfo: { flex: 1, alignItems: 'flex-end', gap: 3 },
  productName: { fontSize: 13, fontWeight: '700', textAlign: 'right', writingDirection: 'rtl' },
  productBrand: { fontSize: 11, textAlign: 'right' },
  productMacros: { fontSize: 10, textAlign: 'right', writingDirection: 'rtl' },
  approximationNote: { fontSize: 10, textAlign: 'right', writingDirection: 'rtl' },
  addCard: { gap: 14 },
  selectedTitle: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  selectedName: { flex: 1, fontSize: 16, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  mealChoice: { flexDirection: 'row-reverse', justifyContent: 'space-between', gap: 5 },
  disclaimer: { fontSize: 10, lineHeight: 16, textAlign: 'right', writingDirection: 'rtl' },
  attributionLinks: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'flex-start', gap: 7 },
  attributionText: { fontSize: 10, textAlign: 'right' },
});
