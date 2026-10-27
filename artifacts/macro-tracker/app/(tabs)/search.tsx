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
import { foodAmountUnit, getFoodByBarcode, searchFoods, type FoodCatalog, type FoodProduct, type FoodSearchProduct } from '@/lib/foods';
import { useColors } from '@/hooks/useColors';

const MEALS: MealName[] = ['الفطور', 'الغداء', 'العشاء', 'وجبة خفيفة'];
const OPEN_FOOD_FACTS_URL = 'https://sa-en.openfoodfacts.org/data';
const ODBL_URL = 'https://opendatacommons.org/licenses/odbl/1.0/';
const CATEGORY_SEARCHES = [
  { label: 'حليب وألبان', query: 'حليب' },
  { label: 'زبادي', query: 'زبادي' },
  { label: 'جبن', query: 'جبن' },
  { label: 'تمور', query: 'تمر' },
  { label: 'شوفان', query: 'oats' },
  { label: 'أرز وحبوب', query: 'أرز' },
  { label: 'خبز', query: 'خبز' },
  { label: 'دجاج', query: 'دجاج' },
  { label: 'تونة', query: 'تونة' },
  { label: 'مشروبات', query: 'مشروبات' },
  { label: 'منتجات بروتين', query: 'protein' },
  { label: 'وجبات خفيفة', query: 'snack' },
];

function foodSourceLabel(food: FoodSearchProduct): string {
  if (food.source === 'manual') {
    return food.nutritionConfidenceReason?.startsWith('مساعدة الذكاء الاصطناعي:')
      ? 'إدخال بمساعدة AI'
      : 'إدخال يدوي';
  }
  return food.catalog === 'saudi' || food.marketCountry === 'Saudi Arabia'
    ? 'Open Food Facts · السعودية'
    : 'Open Food Facts · عالمي';
}

function foodMarketLabel(food: FoodSearchProduct): string {
  if (food.source === 'manual') return '';
  if (food.originCountries?.length) return `المنشأ: ${food.originCountries[0]}`;
  if (food.marketCountry === 'Saudi Arabia') return 'متوفر في السعودية';
  if (food.marketCountries?.length) return `متوفر في ${food.marketCountries[0]}`;
  return 'السوق غير محدد';
}

function ConfidenceBadge({ food }: { food: FoodSearchProduct }) {
  const colors = useColors();
  const confidence = food.nutritionConfidence ?? (food.source === 'manual' ? 'manual' : 'medium');
  const aiAssistedManual = food.source === 'manual' && Boolean(food.nutritionConfidence);
  const label = food.nutritionComplete === false
    ? 'ماكروز ناقصة'
    : aiAssistedManual && confidence === 'low'
      ? 'تقدير AI · منخفض'
      : aiAssistedManual && confidence === 'medium'
        ? 'قراءة AI · تحقق'
    : confidence === 'high'
    ? 'مصدر الشركة'
    : confidence === 'medium'
      ? 'راجع الملصق'
      : confidence === 'low'
        ? 'تحذير غذائي'
        : 'إدخال يدوي';
  const icon = confidence === 'high'
    ? 'check-circle'
    : confidence === 'medium'
      ? 'alert-triangle'
      : confidence === 'low'
        ? 'alert-circle'
        : 'edit-3';
  const tint = confidence === 'high'
    ? colors.protein
    : confidence === 'medium'
      ? colors.carbs
      : confidence === 'low'
        ? colors.destructive
        : colors.mutedForeground;

  return (
    <View style={[styles.confidenceBadge, { backgroundColor: colors.muted }]}>
      <Feather name={icon} size={12} color={tint} />
      <Text style={[styles.confidenceText, { color: tint }]}>{label}</Text>
    </View>
  );
}

export default function SearchScreen() {
  const colors = useColors();
  const {
    selectedFood,
    setSelectedFood,
    addFoods,
    customFoods,
    productLibrary,
    cacheProductResults,
  } = useMacro();
  const [term, setTerm] = useState('');
  const [results, setResults] = useState<FoodSearchProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searchedTerm, setSearchedTerm] = useState('');
  const [searchCatalog, setSearchCatalog] = useState<FoodCatalog | null>(null);
  const [searchPage, setSearchPage] = useState(1);
  const [searchPageCount, setSearchPageCount] = useState(0);
  const [remoteTotal, setRemoteTotal] = useState(0);
  const [remoteCountExact, setRemoteCountExact] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [mealName, setMealName] = useState<MealName>('الغداء');
  const [grams, setGrams] = useState('100');
  const [notice, setNotice] = useState('');
  const [draftItems, setDraftItems] = useState<{ id: string; food: FoodProduct; grams: number }[]>([]);
  const draftCalories = draftItems.reduce(
    (sum, item) => sum + Math.round(item.food.calories * item.grams / 100),
    0,
  );
  const libraryCount = new Set(
    [...customFoods, ...productLibrary].map((food) => food.barcode || food.id),
  ).size;

  useEffect(() => {
    if (!selectedFood?.barcode || selectedFood.source !== 'Open Food Facts') return;
    setResults((current) => [selectedFood, ...current.filter((item) => item.id !== selectedFood.id)]);
  }, [selectedFood]);

  useEffect(() => {
    if (searchedTerm) return;
    const seen = new Set<string>();
    const library = [...customFoods, ...productLibrary].filter((food) => {
      const key = food.barcode || food.id;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    setResults(library.slice(0, 24));
  }, [customFoods, productLibrary, searchedTerm]);

  const runSearch = async (query = term) => {
    const cleaned = query.trim();
    if (!cleaned || loading) return;
    setLoading(true);
    setError('');
    setNotice('');
    setSearchedTerm(cleaned);
    setSearchCatalog(null);
    setSearchPage(1);
    setSearchPageCount(0);
    setRemoteTotal(0);
    setRemoteCountExact(true);
    const seenLocal = new Set<string>();
    const localMatches = [...customFoods, ...productLibrary].filter((food) => {
      const key = food.barcode || food.id;
      if (seenLocal.has(key)) return false;
      seenLocal.add(key);
      return `${food.name} ${food.brand} ${food.barcode ?? ''}`
        .toLocaleLowerCase()
        .includes(cleaned.toLocaleLowerCase());
    });
    try {
      if (/^\d{8,14}$/.test(cleaned)) {
        const found = await getFoodByBarcode(cleaned);
        if (found) cacheProductResults([found]);
        const combined = found
          ? [found, ...localMatches.filter((item) => item.id !== found.id)]
          : localMatches;
        setResults(combined);
        if (combined.length === 0) setNotice('ما لقينا المنتج. جرّب اسمًا آخر أو أضفه يدويًا.');
        return;
      }
      const found = await searchFoods(cleaned, 1);
      cacheProductResults(found.foods);
      const combined = [...localMatches, ...found.foods.filter((item) => !localMatches.some((local) => local.id === item.id))];
      setResults(combined);
      setSearchCatalog(found.catalog);
      setSearchPage(found.page);
      setSearchPageCount(found.pageCount);
      setRemoteTotal(found.total);
      setRemoteCountExact(found.countIsExact);
      if (combined.length === 0) {
        setNotice(found.total > 0
          ? 'وجدنا منتجات، لكن ماكروزها الأساسية غير مكتملة. جرّب باركودًا آخر أو أضف بياناتها يدويًا.'
          : 'ما لقينا المنتج. جرّب اسمًا آخر أو أضفه يدويًا.');
      }
    } catch (err) {
      setResults(localMatches);
      setSearchCatalog(null);
      if (localMatches.length === 0) setError(err instanceof Error ? err.message : 'حدث خطأ أثناء البحث. حاول مرة أخرى.');
      else setNotice('تعذر الاتصال بالكتالوج الآن؛ تظهر منتجاتك المحفوظة على الجهاز.');
    } finally {
      setLoading(false);
    }
  };

  const loadMoreResults = async () => {
    if (!searchCatalog || searchPage >= searchPageCount || loadingMore) return;
    setLoadingMore(true);
    setNotice('');
    try {
      const nextPage = await searchFoods(searchedTerm, searchPage + 1, searchCatalog);
      cacheProductResults(nextPage.foods);
      setResults((current) => {
        const seen = new Set(current.map((item) => item.id));
        return [...current, ...nextPage.foods.filter((item) => !seen.has(item.id))];
      });
      setSearchPage(nextPage.page);
      setSearchPageCount(nextPage.pageCount);
      setRemoteTotal(nextPage.total);
      setRemoteCountExact(nextPage.countIsExact);
    } catch {
      setNotice('تعذر تحميل المزيد الآن. حاول مرة أخرى بعد قليل.');
    } finally {
      setLoadingMore(false);
    }
  };

  const loadGlobalProducts = async () => {
    if (!searchedTerm || searchCatalog !== 'saudi' || loadingMore) return;
    setLoadingMore(true);
    setNotice('');
    try {
      const globalPage = await searchFoods(searchedTerm, 1, 'global');
      cacheProductResults(globalPage.foods);
      setResults((current) => {
        const seen = new Set(current.map((item) => item.id));
        return [...current, ...globalPage.foods.filter((item) => !seen.has(item.id))];
      });
      setSearchCatalog('global');
      setSearchPage(globalPage.page);
      setSearchPageCount(globalPage.pageCount);
      setRemoteTotal(globalPage.total);
      setRemoteCountExact(globalPage.countIsExact);
      setNotice('تم توسيع البحث إلى المنتجات العالمية.');
    } catch {
      setNotice('تعذر تحميل النتائج العالمية الآن. حاول مرة أخرى بعد قليل.');
    } finally {
      setLoadingMore(false);
    }
  };

  const choose = (food: FoodSearchProduct) => {
    if (food.nutritionComplete === false) {
      router.push({
        pathname: '/manual-food',
        params: {
          name: food.name,
          brand: food.brand,
          barcode: food.barcode,
        },
      });
      return;
    }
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
    setDraftItems((current) => [
      ...current,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        food: selectedFood,
        grams: amount,
      },
    ]);
    setSelectedFood(null);
    setGrams('100');
    setNotice('أضيف الصنف للوجبة. تقدر تبحث عن صنف ثاني أو تحفظها الآن.');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const saveDraftMeal = () => {
    const name = mealName.trim();
    if (draftItems.length === 0) return;
    if (!name) {
      setNotice('اكتب اسم الوجبة قبل حفظها.');
      return;
    }
    const count = draftItems.length;
    addFoods(draftItems.map(({ food, grams }) => ({ food, grams })), name);
    setDraftItems([]);
    setMealName('الغداء');
    setNotice(`تم حفظ الوجبة وإضافة ${count} أصناف إلى سجل اليوم.`);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  return (
    <Page>
      <Heading title="ابحث عن منتج" subtitle="مكتبة سعودية وعالمية · ابحث بالاسم أو امسح الباركود" />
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
        <Pressable
          style={styles.quickLink}
          onPress={() => router.push('/manual-food')}
          testID="analyze-product-photo-link"
        >
          <Text style={[styles.quickLinkText, { color: colors.primary }]}>صورة المنتج والذكاء الاصطناعي</Text>
          <Feather name="image" size={14} color={colors.primary} />
        </Pressable>
        <Pressable style={styles.quickLink} onPress={() => router.push('/quick-food')} testID="quick-food-link">
          <Text style={[styles.quickLinkText, { color: colors.primary }]}>اكتب وصف الوجبة</Text>
          <Feather name="zap" size={14} color={colors.primary} />
        </Pressable>
      </View>
      {!searchedTerm ? (
        <Card style={styles.categoryCard}>
          <View style={styles.categoryHeading}>
            <SectionTitle>تصفّح مكتبة المنتجات</SectionTitle>
            <Text style={[styles.categoryHint, { color: colors.mutedForeground }]}>
              ابدأ بالمنتجات السعودية، ثم وسّع النتائج إلى كتالوج العالم
            </Text>
          </View>
          <View style={styles.categoryGrid}>
            {CATEGORY_SEARCHES.map((category, index) => (
              <Pressable
                key={category.label}
                accessibilityRole="button"
                onPress={() => {
                  setTerm(category.query);
                  void runSearch(category.query);
                }}
                style={({ pressed }) => [
                  styles.categoryChip,
                  { backgroundColor: colors.muted, opacity: pressed ? 0.7 : 1 },
                ]}
                testID={`food-category-${index}`}
              >
                <Text style={[styles.categoryChipText, { color: colors.foreground }]}>{category.label}</Text>
              </Pressable>
            ))}
          </View>
        </Card>
      ) : null}
      <Card style={styles.mealNameCard}>
        <Field
          label="اسم الوجبة"
          value={mealName}
          onChangeText={setMealName}
          placeholder="مثال: غداء العمل"
          maxLength={32}
          testID="meal-name-input"
        />
        <View style={styles.mealChoice}>
          {MEALS.map((option) => (
            <Pressable key={option} onPress={() => setMealName(option)} testID={`meal-name-${option}`}>
              <SmallTag label={option} active={mealName === option} />
            </Pressable>
          ))}
        </View>
        <Text style={[styles.mealHint, { color: colors.mutedForeground }]}>
          {draftItems.length > 0
            ? `${draftItems.length} أصناف جاهزة للإضافة إلى الوجبة`
            : 'أضف أكثر من صنف، ثم احفظها كوجبة واحدة.'}
        </Text>
      </Card>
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
          <SectionTitle>{searchedTerm ? 'نتائج البحث' : 'مكتبتك المحفوظة على الجهاز'}</SectionTitle>
          {!searchedTerm ? (
            <Text style={[styles.resultCount, { color: colors.mutedForeground }]}>
              {libraryCount} منتجًا محفوظًا للبحث دون اتصال
            </Text>
          ) : null}
          {searchCatalog && remoteTotal > 0 ? (
            <Text style={[styles.resultCount, { color: colors.mutedForeground }]}>
              {remoteCountExact
                ? `يعرض المصدر ${remoteTotal.toLocaleString('ar')} نتيجة لهذا البحث؛ حمّل المزيد للتصفح.`
                : 'الكتالوج يعرض أكثر من 10,000 نتيجة محتملة؛ تابع التصفح صفحةً بعد صفحة.'}
            </Text>
          ) : null}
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
                  <View style={styles.productBadgeRow}>
                    <ConfidenceBadge food={food} />
                    <SmallTag label={foodSourceLabel(food)} active />
                    {foodMarketLabel(food) ? <SmallTag label={foodMarketLabel(food)} /> : null}
                  </View>
                  {food.nutritionComplete === false ? (
                    <Text style={[styles.incompleteNote, { color: colors.destructive }]}>
                      {food.nutritionConfidenceReason}
                    </Text>
                  ) : (
                    <Text style={[styles.productMacros, { color: colors.mutedForeground }]}>
                      {food.nutritionIsApproximate ? '≈ ' : ''}
                      {food.calories} سعرة · P {food.protein} · C {food.carbs} · F {food.fat} / 100{food.nutritionBasis === '100ml' ? 'مل' : 'غ'}
                    </Text>
                  )}
                  {food.nutritionComplete !== false && food.nutritionConfidence !== 'high' && food.nutritionConfidenceReason ? (
                    <Text style={[styles.approximationNote, { color: colors.mutedForeground }]}>{food.nutritionConfidenceReason}</Text>
                  ) : null}
                </View>
                <Feather
                  name={food.nutritionComplete === false ? 'edit-3' : selectedFood?.id === food.id ? 'check-circle' : 'plus-circle'}
                  size={21}
                  color={food.nutritionComplete === false ? colors.destructive : selectedFood?.id === food.id ? colors.primary : colors.mutedForeground}
                />
              </Card>
            </Pressable>
          ))}
        </View>
      ) : null}
      {searchCatalog && searchPage < searchPageCount ? (
        <ActionButton
          title="عرض المزيد من المنتجات"
          secondary
          onPress={() => void loadMoreResults()}
          loading={loadingMore}
          disabled={loadingMore}
          icon={<Feather name="plus-circle" size={17} color={colors.secondaryForeground} />}
          testID="load-more-products"
        />
      ) : null}
      {searchCatalog === 'saudi' ? (
        <ActionButton
          title="وسّع البحث للمنتجات العالمية والمستوردة"
          secondary
          onPress={() => void loadGlobalProducts()}
          loading={loadingMore}
          disabled={loadingMore}
          icon={<Feather name="globe" size={17} color={colors.secondaryForeground} />}
          testID="load-global-products"
        />
      ) : null}
      {selectedFood ? (
        <Card style={[styles.addCard, { borderColor: colors.primary }]}>
          <View style={styles.selectedTitle}>
            <View style={styles.productBadgeRow}>
              <ConfidenceBadge food={selectedFood} />
              <SmallTag label={foodSourceLabel(selectedFood)} active />
                {foodMarketLabel(selectedFood) ? <SmallTag label={foodMarketLabel(selectedFood)} /> : null}
            </View>
            <Text style={[styles.selectedName, { color: colors.foreground }]}>{selectedFood.name}</Text>
          </View>
          <Field label={`الكمية (${foodAmountUnit(selectedFood)})`} value={grams} onChangeText={setGrams} keyboardType="decimal-pad" placeholder="100" />
          <Text style={[styles.targetMeal, { color: colors.mutedForeground }]}>
            سيُضاف إلى: {mealName.trim() || 'وجبتك'}
          </Text>
          <ActionButton title="أضف الصنف إلى الوجبة" onPress={addSelected} icon={<Feather name="plus" size={17} color={colors.primaryForeground} />} testID="confirm-add-food" />
        </Card>
      ) : null}
      {draftItems.length > 0 ? (
        <Card style={styles.draftCard}>
          <View style={styles.draftHeading}>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              <SectionTitle>{mealName.trim() || 'وجبة جديدة'}</SectionTitle>
              <Text style={[styles.draftSummary, { color: colors.mutedForeground }]}>
                {draftItems.length} أصناف · {draftCalories} سعرة تقريبًا
              </Text>
            </View>
            <View style={[styles.draftIcon, { backgroundColor: colors.accent }]}>
              <Feather name="shopping-bag" size={17} color={colors.accentForeground} />
            </View>
          </View>
          {draftItems.map((item) => (
            <View key={item.id} style={[styles.draftItem, { borderTopColor: colors.border }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`إزالة ${item.food.name} من الوجبة`}
                onPress={() => setDraftItems((current) => current.filter((draft) => draft.id !== item.id))}
                style={styles.removeDraftItem}
                testID={`remove-draft-${item.id}`}
              >
                <Feather name="x" size={17} color={colors.mutedForeground} />
              </Pressable>
              <View style={styles.draftFoodInfo}>
                <Text numberOfLines={1} style={[styles.draftFoodName, { color: colors.foreground }]}>{item.food.name}</Text>
                <Text style={[styles.draftSummary, { color: colors.mutedForeground }]}>
                  {item.grams} {foodAmountUnit(item.food)} · {Math.round(item.food.calories * item.grams / 100)} سعرة
                </Text>
              </View>
              <View style={[styles.draftFoodIcon, { backgroundColor: colors.muted }]}>
                <Feather name="check" size={13} color={colors.primary} />
              </View>
            </View>
          ))}
          <ActionButton
            title={`احفظ الوجبة · ${draftItems.length} أصناف`}
            onPress={saveDraftMeal}
            icon={<Feather name="check" size={17} color={colors.primaryForeground} />}
            testID="save-draft-meal"
          />
        </Card>
      ) : null}
      <Text style={[styles.disclaimer, { color: colors.mutedForeground }]}>
        البيانات من مجتمع Open Food Facts وليست اعتمادًا رسميًا. إذا كانت الماكروز ناقصة، افتح المنتج وأكملها من الملصق قبل تسجيله.
      </Text>
      <Text style={[styles.confidenceLegend, { color: colors.mutedForeground }]}>
        الأخضر: مصدر شركة بلا تحذير تغذوي · الأصفر: مصدر مجتمعي أو قيم تقريبية · الأحمر: ماكروز ناقصة أو تحذير غذائي. العلامة تقديرية وليست تحققًا رسميًا.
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
  quickLinks: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: -5 },
  quickLink: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6, paddingVertical: 7 },
  quickLinkText: { fontSize: 12, fontWeight: '700' },
  categoryCard: { gap: 12 },
  categoryHeading: { alignItems: 'flex-end', gap: 4 },
  categoryHint: { fontSize: 11, textAlign: 'right', writingDirection: 'rtl' },
  categoryGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
  categoryChip: { borderRadius: 16, paddingHorizontal: 11, paddingVertical: 8 },
  categoryChipText: { fontSize: 11, fontWeight: '700', textAlign: 'right' },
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
  incompleteNote: { fontSize: 10, textAlign: 'right', writingDirection: 'rtl', lineHeight: 15 },
  approximationNote: { fontSize: 10, textAlign: 'right', writingDirection: 'rtl' },
  resultCount: { fontSize: 11, textAlign: 'right', writingDirection: 'rtl' },
  productBadgeRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 5, flexWrap: 'wrap' },
  confidenceBadge: { flexDirection: 'row-reverse', alignItems: 'center', gap: 4, paddingVertical: 4, paddingHorizontal: 7, borderRadius: 20 },
  confidenceText: { fontSize: 9, fontWeight: '800' },
  addCard: { gap: 14 },
  mealNameCard: { gap: 12 },
  selectedTitle: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  selectedName: { flex: 1, fontSize: 16, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  mealChoice: { flexDirection: 'row-reverse', justifyContent: 'space-between', gap: 5 },
  mealHint: { fontSize: 11, lineHeight: 17, textAlign: 'right', writingDirection: 'rtl' },
  targetMeal: { fontSize: 12, textAlign: 'right', writingDirection: 'rtl' },
  draftCard: { gap: 13 },
  draftHeading: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  draftIcon: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  draftSummary: { fontSize: 11, textAlign: 'right', writingDirection: 'rtl' },
  draftItem: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, borderTopWidth: 1, paddingTop: 10 },
  removeDraftItem: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  draftFoodInfo: { flex: 1, alignItems: 'flex-end', gap: 3 },
  draftFoodName: { fontSize: 13, fontWeight: '700', textAlign: 'right' },
  draftFoodIcon: { width: 26, height: 26, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  disclaimer: { fontSize: 10, lineHeight: 16, textAlign: 'right', writingDirection: 'rtl' },
  confidenceLegend: { fontSize: 10, lineHeight: 17, textAlign: 'right', writingDirection: 'rtl' },
  attributionLinks: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'flex-start', gap: 7 },
  attributionText: { fontSize: 10, textAlign: 'right' },
});
