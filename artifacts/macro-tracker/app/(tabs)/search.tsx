'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import { getApprovedFoodCorrection } from '@workspace/api-client-react';
import { Feather } from '@/components/SafeFeather';
import { AppText as Text } from '@/components/AppTypography';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActionButton, Card, VirtualizedPage } from '@/components/MacroUI';
import { isConfirmedFood, ProductTile, TileSkeleton } from '@/components/FoodCatalogUI';
import { ProductDetailSheet } from '@/components/ProductDetailSheet';
import { MealDraftEditor } from '@/components/MealDraftEditor';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useFavorites } from '@/context/FavoritesContext';
import { useMacro } from '@/context/MacroContext';
import { useColors } from '@/hooks/useColors';
import { defaultFoodAmount, foodAmountUnit, getFoodByBarcode, RESTAURANT_BRANDS, searchFoods, searchRestaurantFoods, type FoodCatalog, type FoodProduct, type FoodSearchProduct } from '@/lib/foods';
import { withSavedFoodName } from '@/lib/food-name-alias';
import { isBarcodeSearchQuery, matchesLocalFoodSearch, normalizeBarcodeDigits } from '@/lib/food-search-normalization';
import { draftId, formatDateKey, isValidDateKey, recentFoodsFromEntries, sumDraft, type DraftItem } from '@/lib/meal-draft';

const OPEN_FOOD_FACTS_URL = 'https://sa-en.openfoodfacts.org/data';
const ODBL_URL = 'https://opendatacommons.org/licenses/odbl/1.0/';
/** Keyword shortcuts that run a text search. They are not official categories. */
const KEYWORD_SHORTCUTS = [
  { get label() { return tx('حليب وألبان'); }, query: 'حليب', icon: 'droplet' },
  { get label() { return tx('زبادي'); }, query: 'زبادي', icon: 'circle' },
  { get label() { return tx('جبن'); }, query: 'جبن', icon: 'square' },
  { get label() { return tx('تمور'); }, query: 'تمر', icon: 'sun' },
  { get label() { return tx('شوفان'); }, query: 'oats', icon: 'wind' },
  { get label() { return tx('أرز وحبوب'); }, query: 'أرز', icon: 'grid' },
  { get label() { return tx('خبز'); }, query: 'خبز', icon: 'layers' },
  { get label() { return tx('دجاج'); }, query: 'دجاج', icon: 'feather' },
  { get label() { return tx('تونة'); }, query: 'تونة', icon: 'anchor' },
  { get label() { return tx('مشروبات'); }, query: 'مشروبات', icon: 'coffee' },
  { get label() { return tx('بروتين'); }, query: 'protein', icon: 'zap' },
  { get label() { return tx('سناكات'); }, query: 'snack', icon: 'package' },
] as const;

type View_ = 'catalog' | 'favorites' | 'recent' | 'restaurants';

function uniqueByKey(foods: FoodSearchProduct[]): FoodSearchProduct[] {
  const seen = new Set<string>();
  return foods.filter((food) => {
    const key = food.barcode || food.id;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function confirmedFirst(foods: FoodSearchProduct[]) {
  return foods
    .map((food, index) => ({ food, index }))
    .sort((a, b) => Number(isConfirmedFood(b.food)) - Number(isConfirmedFood(a.food)) || a.index - b.index)
    .map(({ food }) => food);
}

function chunkIntoPairs<T>(items: T[]): T[][] {
  const rows: T[][] = [];
  for (let index = 0; index < items.length; index += 2) {
    rows.push(items.slice(index, index + 2));
  }
  return rows;
}

export default function CatalogScreen() {
  useUiLanguage();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { view: requestedView, solo: requestedSolo } = useLocalSearchParams<{ view?: string; solo?: string }>();
  const {
    entries,
    selectedFood,
    setSelectedFood,
    addFoods,
    customFoods,
    productLibrary,
    cacheProductResults,
    selectedDiaryDate,
    setSelectedDiaryDate,
    userSignedIn,
  } = useMacroWithAccount();
  const { favorites, isFavorite, toggleFavorite, favoritesReady, favoritesSyncStatus, retryFavoritesSync } = useFavorites();

  const [view, setView] = useState<View_>('catalog');
  const [scope, setScope] = useState<FoodCatalog>('saudi');
  const [term, setTerm] = useState('');
  const [debouncedTerm, setDebouncedTerm] = useState('');
  const [searchedTerm, setSearchedTerm] = useState('');
  const [results, setResults] = useState<FoodSearchProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(0);
  const [total, setTotal] = useState(0);
  const [countExact, setCountExact] = useState(true);
  const requestIdRef = useRef(0);
  const searchAbortRef = useRef<AbortController | null>(null);
  const [restaurantBrand, setRestaurantBrand] = useState('الكل');

  const [detail, setDetail] = useState<FoodSearchProduct | null>(null);
  const [detailFromBarcode, setDetailFromBarcode] = useState(false);
  const [barcodeDate, setBarcodeDate] = useState(selectedDiaryDate);
  const [barcodeMeal, setBarcodeMeal] = useState('الغداء');
  const [detailError, setDetailError] = useState('');
  const checkedCorrection = useRef('');
  useEffect(() => {
    if (!detail) {
      checkedCorrection.current = '';
      return;
    }
    if (checkedCorrection.current === detail.id) return;
    checkedCorrection.current = detail.id;
    void getApprovedFoodCorrection({
      name: detail.name,
      brand: detail.brand,
      ...(detail.barcode ? { barcode: detail.barcode } : {}),
    }).then((values) => {
      if (!values) return;
      setDetail((current) => current?.id === detail.id ? { ...current, ...values } as FoodSearchProduct : current);
    }).catch(() => undefined);
  }, [detail]);
  const barcodeAddedRef = useRef(false);
  const [detailGrams, setDetailGrams] = useState(100);
  const [draft, setDraft] = useState<DraftItem[]>([]);
  const [draftOpen, setDraftOpen] = useState(false);
  const [mealName, setMealName] = useState('الغداء');
  const [draftDate, setDraftDate] = useState(selectedDiaryDate);
  const [toast, setToast] = useState('');

  const library = useMemo(() => uniqueByKey([...customFoods, ...productLibrary]), [customFoods, productLibrary]);
  const recent = useMemo(() => recentFoodsFromEntries(entries), [entries]);
  const draftTotals = sumDraft(draft.filter((item) => Number.isFinite(item.grams)));

  useEffect(() => {
    if (requestedSolo === '1') {
      setView('favorites');
    } else if (requestedView === 'favorites' || requestedView === 'recent' || requestedView === 'restaurants') {
      setView(requestedView);
    }
  }, [requestedSolo, requestedView]);

  useEffect(() => () => {
    searchAbortRef.current?.abort();
  }, []);

  // Barcode scanner hands back a product through context; open it in detail.
  useEffect(() => {
    if (!selectedFood) return;
    setDetail(withSavedFoodName(selectedFood, customFoods));
    setDetailGrams(defaultFoodAmount(selectedFood));
    setDetailFromBarcode(true);
    setBarcodeDate(selectedDiaryDate);
    setBarcodeMeal('الغداء');
    setDetailError('');
    barcodeAddedRef.current = false;
    setSelectedFood(null);
  }, [selectedFood, setSelectedFood, selectedDiaryDate, customFoods]);

  useEffect(() => {
    if (!draftOpen && draft.length === 0) setDraftDate(selectedDiaryDate);
  }, [selectedDiaryDate, draftOpen, draft.length]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedTerm(term), 120);
    return () => clearTimeout(timer);
  }, [term]);

  const runSearch = async (query: string, catalog: FoodCatalog = scope) => {
    const cleaned = query.trim();
    if (!cleaned) return;
    const requestId = ++requestIdRef.current;
    searchAbortRef.current?.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;
    setView('catalog');
    setLoading(true);
    setLoadingMore(false);
    setError('');
    setNotice('');
    setSearchedTerm(cleaned);
    setPage(1);
    setPageCount(0);
    setTotal(0);
    const barcodeSearch = isBarcodeSearchQuery(cleaned);
    const normalizedBarcode = normalizeBarcodeDigits(cleaned);
    const localMatches = library.filter((food) => matchesLocalFoodSearch(cleaned, food));
    setResults(localMatches);
    try {
      if (barcodeSearch) {
        const found = await getFoodByBarcode(normalizedBarcode, controller.signal);
        if (requestId !== requestIdRef.current) return;
        if (found) cacheProductResults([found]);
        const combined = uniqueByKey(found ? [withSavedFoodName(found, customFoods), ...localMatches] : localMatches);
        setResults(combined);
        if (combined.length === 0) setNotice(tx('لم نجد هذا الباركود. أضفه يدويًا من الملصق.'));
        return;
      }
      const found = await searchFoods(cleaned, 1, catalog, controller.signal);
      if (requestId !== requestIdRef.current) return;
      cacheProductResults(found.foods);
      setResults(confirmedFirst(uniqueByKey([...localMatches, ...found.foods.map((food) => withSavedFoodName(food, customFoods))])));
      setPage(found.page);
      setPageCount(found.pageCount);
      setTotal(found.total);
      setCountExact(found.countIsExact);
      if (localMatches.length + found.foods.length === 0) {
        setNotice(catalog === 'saudi'
          ? tx('لا نتائج في السوق السعودي. جرّب البحث العالمي أو كلمة أخرى.')
          : tx('لا نتائج. جرّب كلمة بالعربية أو الإنجليزية، أو أضف المنتج يدويًا.'));
      }
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      if (controller.signal.aborted || (err instanceof Error && err.name === 'AbortError')) return;
      if (localMatches.length === 0) setError(err instanceof Error ? err.message : tx('تعذر الوصول للكتالوج.'));
      else setNotice(tx('تعذر الاتصال بالكتالوج؛ تظهر منتجاتك المحفوظة على الجهاز فقط.'));
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
        if (searchAbortRef.current === controller) searchAbortRef.current = null;
      }
    }
  };

  const loadMore = async () => {
    if (loading || loadingMore || page >= pageCount || !searchedTerm) return;
    const requestId = requestIdRef.current;
    searchAbortRef.current?.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;
    setLoadingMore(true);
    try {
      const next = await searchFoods(searchedTerm, page + 1, scope, controller.signal);
      if (requestId !== requestIdRef.current) return;
      cacheProductResults(next.foods);
      setResults((current) => confirmedFirst(uniqueByKey([...current, ...next.foods.map((food) => withSavedFoodName(food, customFoods))])));
      setPage(next.page);
      setPageCount(next.pageCount);
      setTotal(next.total);
      setCountExact(next.countIsExact);
    } catch (error) {
      if (requestId === requestIdRef.current && !controller.signal.aborted && !(error instanceof Error && error.name === 'AbortError')) {
        setNotice(tx('تعذر تحميل المزيد. حاول مرة أخرى.'));
      }
    } finally {
      if (requestId === requestIdRef.current) {
        setLoadingMore(false);
        if (searchAbortRef.current === controller) searchAbortRef.current = null;
      }
    }
  };

  const switchScope = (next: FoodCatalog) => {
    if (next === scope) return;
    setScope(next);
    if (searchedTerm) void runSearch(searchedTerm, next);
  };

  const clearSearch = () => {
    requestIdRef.current += 1;
    searchAbortRef.current?.abort();
    searchAbortRef.current = null;
    setTerm('');
    setSearchedTerm('');
    setResults([]);
    setLoading(false);
    setLoadingMore(false);
    setError('');
    setNotice('');
    setPageCount(0);
  };

  const openDetail = (food: FoodSearchProduct, grams = defaultFoodAmount(food)) => {
    setDetailFromBarcode(false);
    setDetailError('');
    setDetail(withSavedFoodName(food, customFoods));
    setDetailGrams(grams);
    Haptics.selectionAsync().catch(() => {});
  };

  const addToDraft = (food: FoodProduct, grams: number) => {
    if (detailFromBarcode) {
      if (barcodeAddedRef.current) return;
      if (!isValidDateKey(barcodeDate) || !barcodeMeal.trim() ||
        !Number.isFinite(grams) || grams <= 0 || grams > 5000) {
        setDetailError(tx('راجع الكمية والتاريخ والوجبة قبل الإضافة.'));
        return;
      }
      // A barcode confirmation commits to the diary, not the unrelated meal draft.
      // Capture the chosen target explicitly; never silently replace it with today.
      barcodeAddedRef.current = true;
      addFoods([{ food, grams }], barcodeMeal, barcodeDate);
      setSelectedDiaryDate(barcodeDate);
      setDetail(null);
      setDetailFromBarcode(false);
      setDetailError('');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.replace('/(tabs)');
      return;
    }
    setDraft((current) => [...current, { id: draftId(), food, grams }]);
    setDetail(null);
    setToast(tx('أضيف {0} للمسودة', food.name));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  };

  const saveDraft = (items: DraftItem[], name: string, date: string) => {
    addFoods(items.map(({ food, grams }) => ({ food, grams })), name, date);
    setSelectedDiaryDate(date);
    setDraft([]);
    setDraftOpen(false);
    setMealName('الغداء');
    setToast(tx('حُفظت {0} في {1}', name, formatDateKey(date)));
  };

  const showCatalogHome = view === 'catalog' && !searchedTerm;
  const gridItems: { food: FoodSearchProduct; caption?: string; grams?: number }[] =
    view === 'favorites'
      ? favorites.map((food) => ({ food: withSavedFoodName(food, customFoods) }))
      : view === 'recent'
        ? recent.map((item) => ({
          food: withSavedFoodName(item.food, customFoods),
          grams: item.lastGrams,
          caption: tx('آخر مرة {0} · {1} {2}', formatDateKey(item.lastUsed), item.lastGrams, foodAmountUnit(item.food)),
        }))
        : showCatalogHome
          ? library.slice(0, 12).map((food) => ({ food }))
          : results.map((food) => ({ food }));
  const soloFavorites = requestedSolo === '1' && view === 'favorites';
  const restaurantResults = useMemo(
    () => searchRestaurantFoods(debouncedTerm, restaurantBrand),
    [debouncedTerm, restaurantBrand],
  );
  const restaurantRows = useMemo(() => chunkIntoPairs(restaurantResults), [restaurantResults]);
  const gridRows = useMemo(() => chunkIntoPairs(gridItems), [gridItems]);
  const restaurantListHeader = (
    <View style={logicalStyle({ gap: 14, paddingBottom: 14 })}>
      <View style={logicalStyle({ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' })}>
        <View style={logicalStyle({ alignItems: 'flex-end', gap: 3 })}>
          <Text style={logicalStyle([styles.title, { color: colors.foreground }])}>{tx('وجبات المطاعم')}</Text>
          <Text style={logicalStyle([styles.subtitle, { color: colors.mutedForeground }])}>
            {restaurantBrand === 'الكل'
              ? tx('{0} وجبة من {1} مطعمًا', restaurantResults.length, RESTAURANT_BRANDS.length)
              : tx('{0} وجبة · {1}', restaurantResults.length, restaurantBrand)}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setView('catalog');
            setTerm('');
            router.setParams({ view: 'catalog' });
          }}
          testID="restaurants-back-to-catalog"
          style={logicalStyle([styles.scopeChip, { borderColor: colors.border }])}
        >
          <Text style={logicalStyle([styles.scopeText, { color: colors.foreground }])}>{tx('مكتبة الأغذية')}</Text>
        </Pressable>
      </View>
      <View style={logicalStyle([styles.searchBox, { backgroundColor: colors.card, borderColor: colors.border }])}>
        <Feather name="search" size={18} color={colors.mutedForeground} />
        <TextInput
          value={term}
          onChangeText={setTerm}
          placeholder={tx('ابحث عن وجبة أو مطعم')}
          placeholderTextColor={colors.mutedForeground}
          returnKeyType="search"
          autoCapitalize="none"
          testID="restaurant-search-input"
          style={logicalStyle([styles.searchInput, { color: colors.foreground }])}
        />
        {term ? (
          <Pressable onPress={() => setTerm('')} hitSlop={8} accessibilityLabel={tx('مسح البحث')} testID="clear-restaurant-search">
            <Feather name="x-circle" size={18} color={colors.mutedForeground} />
          </Pressable>
        ) : null}
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.shortcutRow}
        style={logicalStyle({ transform: [{ scaleX: -1 }] })}
      >
        {['الكل', ...RESTAURANT_BRANDS].map((brand) => (
          <Pressable
            key={brand}
            onPress={() => setRestaurantBrand(brand)}
            accessibilityState={{ selected: restaurantBrand === brand }}
            testID={`restaurant-brand-${brand === 'الكل' ? 'all' : RESTAURANT_BRANDS.indexOf(brand)}`}
            style={logicalStyle(({ pressed }) => [
              styles.scopeChip,
              {
                backgroundColor: restaurantBrand === brand ? colors.primary : colors.card,
                borderColor: restaurantBrand === brand ? colors.primary : colors.border,
                opacity: pressed ? 0.75 : 1,
                transform: [{ scaleX: -1 }],
              },
            ])}
          >
            <Text style={logicalStyle([
              styles.scopeText,
              { color: restaurantBrand === brand ? colors.primaryForeground : colors.foreground },
            ])}>{brand === 'الكل' ? tx('الكل') : brand}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
  const screenOverlays = (
    <>
      {toast ? (
        <View pointerEvents="none" style={logicalStyle([styles.toast, { backgroundColor: colors.foreground, bottom: (draft.length > 0 ? 170 : 110) + insets.bottom }])}>
          <Text style={logicalStyle([styles.toastText, { color: colors.background }])}>{toast}</Text>
        </View>
      ) : null}
      {draft.length > 0 ? (
        <Pressable
          onPress={() => setDraftOpen(true)}
          testID="open-meal-draft"
          style={logicalStyle(({ pressed }) => [styles.draftBar, { backgroundColor: colors.primary, bottom: 96 + insets.bottom, opacity: pressed ? 0.9 : 1 }])}
        >
          <View style={logicalStyle([styles.draftCount, { backgroundColor: colors.primaryForeground }])}>
            <Text style={logicalStyle([styles.draftCountText, { color: colors.primary }])}>{draft.length}</Text>
          </View>
          <View style={logicalStyle({ flex: 1, alignItems: 'flex-end' })}>
            <Text style={logicalStyle([styles.draftTitle, { color: colors.primaryForeground }])}>{tx('مراجعة الوجبة وحفظها')}</Text>
            <Text style={logicalStyle([styles.draftSub, { color: colors.primaryForeground }])}>{draftTotals.calories} {tx(' سعرة · ')}{formatDateKey(draftDate)}</Text>
          </View>
          <Feather name="chevron-up" size={20} color={colors.primaryForeground} />
        </Pressable>
      ) : null}
      <ProductDetailSheet
        food={detail}
        initialGrams={detailGrams}
        favorite={detail ? isFavorite(detail) : false}
        onToggleFavorite={() => detail && toggleFavorite(detail)}
        onClose={() => setDetail(null)}
        onAdd={addToDraft}
        error={detailError}
        diaryTarget={detailFromBarcode ? {
          date: barcodeDate,
          meal: barcodeMeal,
          onDateChange: date => { setBarcodeDate(date); setDetailError(''); },
          onMealChange: meal => { setBarcodeMeal(meal); setDetailError(''); },
        } : undefined}
      />
      <Modal visible={draftOpen} animationType="slide" transparent onRequestClose={() => setDraftOpen(false)}>
        <View style={logicalStyle(styles.backdrop)}>
          <Pressable style={logicalStyle(StyleSheet.absoluteFill)} onPress={() => setDraftOpen(false)} />
          <View style={logicalStyle([styles.sheet, { backgroundColor: colors.background, paddingBottom: insets.bottom + 12 }])}>
            <View style={logicalStyle(styles.sheetHead)}>
              <Pressable onPress={() => setDraftOpen(false)} hitSlop={8} testID="close-meal-draft" style={logicalStyle([styles.closeBtn, { backgroundColor: colors.muted }])}>
                <Feather name="x" size={18} color={colors.foreground} />
              </Pressable>
              <Pressable onPress={() => setDraftOpen(false)} testID="draft-add-more">
                <Text style={logicalStyle([styles.addMore, { color: colors.primary }])}>{tx('أضف صنفًا آخر')}</Text>
              </Pressable>
            </View>
            <KeyboardAwareScrollViewCompat contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 12 }} keyboardShouldPersistTaps="handled">
              <MealDraftEditor
                items={draft}
                onItemsChange={setDraft}
                mealName={mealName}
                onMealNameChange={setMealName}
                date={draftDate}
                onDateChange={setDraftDate}
                onSave={saveDraft}
              />
            </KeyboardAwareScrollViewCompat>
          </View>
        </View>
      </Modal>
    </>
  );

  if (view === 'restaurants') {
    return (
      <VirtualizedPage
        data={restaurantRows}
        keyExtractor={(row) => row[0]?.id ?? 'empty'}
        extraData={favorites}
        ListHeaderComponent={restaurantListHeader}
        ListFooterComponent={(
          <View style={logicalStyle(styles.legend)}>
            <Text style={logicalStyle([styles.legendText, { color: colors.mutedForeground }])}>
              {tx('بعض القيم من مصادر ثانوية أو قوائم أسواق أخرى، وقد تختلف عن فروع السعودية. تظهر الماكروز الناقصة بوضوح ولا تُسجل كصفر.')}</Text>
          </View>
        )}
        renderItem={({ item }) => (
          <View style={logicalStyle(styles.grid)}>
            {item.map((food) => (
              <ProductTile
                key={food.id}
                food={food}
                favorite={isFavorite(food)}
                onPress={() => openDetail(food)}
                onToggleFavorite={() => toggleFavorite(food)}
              />
            ))}
          </View>
        )}
        overlays={screenOverlays}
      />
    );
  }

  if (soloFavorites) {
    return (
      <VirtualizedPage
        data={gridRows}
        keyExtractor={(row) => row[0]?.food.barcode || row[0]?.food.id || 'favorite-empty'}
        extraData={favorites}
        ListHeaderComponent={(
          <View style={logicalStyle({ gap: 10, paddingBottom: 14 })}>
          <View style={logicalStyle({ flexDirection: 'row-reverse', alignItems: 'center', gap: 12 })}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tx('رجوع')}
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
              testID="favorites-solo-back"
              style={logicalStyle([styles.iconBtn, { backgroundColor: colors.muted }])}
            >
              <Feather name="arrow-right" size={19} color={colors.foreground} />
            </Pressable>
            <Text style={logicalStyle([styles.title, { color: colors.foreground, flex: 1 }])}>{tx('المفضلة')}</Text>
            <Text style={logicalStyle({ color: colors.mutedForeground, fontSize: 12, fontWeight: '700' })}>
              {favorites.length}
            </Text>
          </View>
          {userSignedIn && favoritesSyncStatus === 'error' ? (
            <Pressable onPress={retryFavoritesSync} accessibilityRole="button" testID="favorites-sync-retry">
              <Text style={logicalStyle({ color: colors.primary, textAlign: 'right', fontSize: 12, fontWeight: '700' })}>
                {tx('إعادة المزامنة')}
              </Text>
            </Pressable>
          ) : null}
          </View>
        )}
        renderItem={({ item: row }) => (
          <View style={logicalStyle(styles.gridRow)}>
            {row.map(({ food, caption, grams }) => (
              <ProductTile
                key={`favorites-${food.barcode || food.id}`}
                food={food}
                caption={caption}
                favorite={isFavorite(food)}
                onPress={() => openDetail(food, grams)}
                onToggleFavorite={() => toggleFavorite(food)}
              />
            ))}
          </View>
        )}
        ListFooterComponent={(
          <View style={logicalStyle({ gap: 12, paddingTop: 4 })}>
            {!favoritesReady || loading ? (
              <View style={logicalStyle(styles.grid)}>
                {Array.from({ length: 4 }, (_, index) => <TileSkeleton key={`favorite-skeleton-${index}`} />)}
              </View>
            ) : null}
          {favoritesReady && gridItems.length === 0 ? (
            <Card style={logicalStyle(styles.stateCard)}>
              <Feather name="heart" size={24} color={colors.primary} />
              <Text style={logicalStyle([styles.stateTitle, { color: colors.foreground }])}>{tx('لا مفضلة بعد')}</Text>
              <Text style={logicalStyle([styles.stateText, { color: colors.mutedForeground }])}>{tx('اضغط القلب على أي منتج لتجده هنا بسرعة.')}</Text>
            </Card>
          ) : null}
          </View>
        )}
        overlays={screenOverlays}
      />
    );
  }

  return (
    <VirtualizedPage
      data={gridRows}
      keyExtractor={(row) => row[0]?.food.barcode || row[0]?.food.id || 'catalog-empty'}
      extraData={favorites}
      ListHeaderComponent={(
        <View style={logicalStyle({ gap: 14, paddingBottom: 14 })}>
        <View style={logicalStyle(styles.header)}>
          <Text style={logicalStyle([styles.title, { color: colors.foreground }])}>{tx('مكتبة الأغذية')}</Text>
          <Text style={logicalStyle([styles.subtitle, { color: colors.mutedForeground }])}>
            {tx('منتجات البقالة · ابحث بالعربي أو English')}</Text>
        </View>

        <View style={logicalStyle(styles.searchRow)}>
          <View style={logicalStyle([styles.searchBox, { backgroundColor: colors.card, borderColor: colors.border }])}>
            <Feather name="search" size={18} color={colors.mutedForeground} />
            <TextInput
              value={term}
              onChangeText={setTerm}
              placeholder={tx('حليب، labneh، باركود...')}
              placeholderTextColor={colors.mutedForeground}
              returnKeyType="search"
              onSubmitEditing={() => void runSearch(term)}
              autoCapitalize="none"
              testID="food-search-input"
              style={logicalStyle([styles.searchInput, { color: colors.foreground }])}
            />
            {term || searchedTerm ? (
              <Pressable onPress={clearSearch} hitSlop={8} accessibilityLabel={tx('مسح البحث')} testID="clear-search">
                <Feather name="x-circle" size={18} color={colors.mutedForeground} />
              </Pressable>
            ) : null}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tx('ابحث')}
            onPress={() => void runSearch(term)}
            disabled={!term.trim()}
            testID="search-foods"
            style={logicalStyle(({ pressed }) => [styles.iconBtn, { backgroundColor: colors.primary, opacity: !term.trim() ? 0.5 : pressed ? 0.8 : 1 }])}
          >
            <Feather name="arrow-left" size={20} color={colors.primaryForeground} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tx('مسح باركود')}
            onPress={() => router.push('/scan')}
            testID="open-scanner"
            style={logicalStyle(({ pressed }) => [styles.iconBtn, { backgroundColor: colors.accent, opacity: pressed ? 0.75 : 1 }])}
          >
            <Feather name="camera" size={20} color={colors.accentForeground} />
          </Pressable>
        </View>

        <View style={logicalStyle([styles.segment, { backgroundColor: colors.muted }])}>
          {([
            ['catalog', tx('الكتالوج'), 'book-open'],
            ['restaurants', tx('مطاعم'), 'shopping-bag'],
            ['favorites', tx('المفضلة{0}', favorites.length ? ` ${favorites.length}` : ''), 'heart'],
            ['recent', tx('الأخيرة'), 'clock'],
          ] as const).map(([key, label, icon]) => {
            const active = view === key;
            return (
              <Pressable
                key={key}
                onPress={() => {
                  setView(key);
                  router.setParams({ view: key });
                }}
                testID={`catalog-view-${key}`}
                accessibilityState={{ selected: active }}
                style={logicalStyle([styles.segmentItem, active && { backgroundColor: colors.card }])}
              >
                <Feather name={icon} size={14} color={active ? colors.primary : colors.mutedForeground} />
                <Text style={logicalStyle([styles.segmentText, { color: active ? colors.foreground : colors.mutedForeground }])}>{label}</Text>
              </Pressable>
            );
          })}
        </View>

        {view === 'catalog' ? (
          <View style={logicalStyle(styles.scopeRow)}>
            <Text style={logicalStyle([styles.scopeLabel, { color: colors.mutedForeground }])}>{tx('سوق البيع:')}</Text>
            {([['saudi', tx('السعودية')], ['global', tx('عالمي')]] as const).map(([key, label]) => (
              <Pressable
                key={key}
                onPress={() => switchScope(key)}
                testID={`catalog-scope-${key}`}
                style={logicalStyle([styles.scopeChip, { borderColor: scope === key ? colors.primary : colors.border, backgroundColor: scope === key ? colors.primary : 'transparent' }])}
              >
                <Text style={logicalStyle([styles.scopeText, { color: scope === key ? colors.primaryForeground : colors.foreground }])}>{label}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {showCatalogHome ? (
          <View style={logicalStyle(styles.shortcutWrap)}>
            <Text style={logicalStyle([styles.sectionLabel, { color: colors.foreground }])}>{tx('اختصارات بحث سريعة')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.shortcutRow} style={logicalStyle({ transform: [{ scaleX: -1 }] })}>
              {KEYWORD_SHORTCUTS.map((item, index) => (
                <Pressable
                  key={item.label}
                  onPress={() => {
                    setTerm(item.query);
                    void runSearch(item.query);
                  }}
                  testID={`food-category-${index}`}
                  style={logicalStyle(({ pressed }) => [styles.shortcut, { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.7 : 1, transform: [{ scaleX: -1 }] }])}
                >
                  <View style={logicalStyle([styles.shortcutIcon, { backgroundColor: colors.secondary }])}>
                    <Feather name={item.icon} size={16} color={colors.secondaryForeground} />
                  </View>
                  <Text style={logicalStyle([styles.shortcutText, { color: colors.foreground }])}>{item.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <Text style={logicalStyle([styles.hint, { color: colors.mutedForeground }])}>
              {tx('الاختصارات كلمات بحث وليست تصنيفات رسمية.')}</Text>
            <View style={logicalStyle(styles.linkRow)}>
              <LinkChip icon="edit-3" label={tx('منتج يدوي')} onPress={() => router.push('/manual-food')} testID="analyze-product-photo-link" />
              <LinkChip icon="zap" label={tx('اكتب وش أكلت')} onPress={() => router.push('/quick-food')} testID="quick-food-link" />
              <LinkChip icon="book" label={tx('وصفاتي')} onPress={() => router.push('/recipes')} testID="search-open-recipes" />
            </View>
          </View>
        ) : null}

        {view === 'catalog' && searchedTerm ? (
          <View style={logicalStyle(styles.resultHead)}>
            <Text style={logicalStyle([styles.sectionLabel, { color: colors.foreground }])}>{tx('نتائج «')}{searchedTerm}»</Text>
            {!loading && total > 0 ? (
              <Text style={logicalStyle([styles.hint, { color: colors.mutedForeground }])}>
                {countExact ? tx('{0} نتيجة في المصدر', total.toLocaleString('ar')) : tx('أكثر من 10,000 نتيجة محتملة')} · {scope === 'saudi' ? tx('السوق السعودي') : tx('عالمي')}
              </Text>
            ) : null}
          </View>
        ) : null}
        {showCatalogHome && library.length > 0 ? (
          <Text style={logicalStyle([styles.sectionLabel, { color: colors.foreground }])}>{tx('محفوظ على جهازك · ')}{library.length}</Text>
        ) : null}
        {view === 'favorites' ? (
          userSignedIn && favoritesSyncStatus === 'error' ? (
            <Pressable onPress={retryFavoritesSync} accessibilityRole="button" testID="favorites-sync-retry">
              <Text style={logicalStyle({ color: colors.primary, textAlign: 'right', fontSize: 12, fontWeight: '700' })}>
                {tx('إعادة المزامنة')}
              </Text>
            </Pressable>
          ) : null
        ) : null}

        {error ? (
          <Card style={logicalStyle(styles.stateCard)}>
            <Feather name="wifi-off" size={22} color={colors.destructive} />
            <Text style={logicalStyle([styles.stateText, { color: colors.foreground }])}>{error}</Text>
            <ActionButton title={tx('إعادة المحاولة')} secondary onPress={() => void runSearch(searchedTerm)} testID="retry-search" />
          </Card>
        ) : null}
        {notice ? <Text style={logicalStyle([styles.notice, { color: colors.mutedForeground }])}>{notice}</Text> : null}

        {view === 'catalog' && searchedTerm && scope === 'saudi' && !loading && page >= pageCount ? (
          <ActionButton
            title={tx('ابحث في الكتالوج العالمي')}
            secondary
            onPress={() => switchScope('global')}
            icon={<Feather name="globe" size={17} color={colors.secondaryForeground} />}
            testID="load-global-products"
          />
        ) : null}
        </View>
      )}
      renderItem={({ item: row }) => (
        <View style={logicalStyle(styles.gridRow)}>
          {row.map(({ food, caption, grams }) => (
            <ProductTile
              key={`${view}-${food.barcode || food.id}`}
              food={food}
              caption={caption}
              favorite={isFavorite(food)}
              onPress={() => openDetail(food, grams)}
              onToggleFavorite={() => toggleFavorite(food)}
            />
          ))}
        </View>
      )}
      ListFooterComponent={(
        <View style={logicalStyle({ gap: 12, paddingTop: 4 })}>
        {loading || (view === 'favorites' && !favoritesReady) ? (
          <View style={logicalStyle(styles.grid)}>
            {Array.from({ length: 4 }, (_, i) => <TileSkeleton key={`sk-${i}`} />)}
          </View>
        ) : null}
        {!loading && gridItems.length === 0 && !error ? (
          <Card style={logicalStyle(styles.stateCard)}>
            <Feather name={view === 'favorites' ? 'heart' : view === 'recent' ? 'clock' : 'search'} size={24} color={colors.primary} />
            <Text style={logicalStyle([styles.stateTitle, { color: colors.foreground }])}>
              {view === 'favorites' ? tx('لا مفضلة بعد') : view === 'recent' ? tx('لا منتجات مستخدمة بعد') : searchedTerm ? tx('لا نتائج') : tx('ابدأ ببحث أو اختصار')}
            </Text>
            <Text style={logicalStyle([styles.stateText, { color: colors.mutedForeground }])}>
              {view === 'favorites'
                ? tx('اضغط القلب على أي منتج لتجده هنا بسرعة.')
                : view === 'recent'
                  ? tx('المنتجات التي تسجلها في يومياتك تظهر هنا بالأحدث أولًا.')
                  : tx('جرّب اسمًا آخر أو امسح الباركود.')}
            </Text>
          </Card>
        ) : null}

        {view === 'catalog' && searchedTerm && page < pageCount && !loading ? (
          <ActionButton
            title={tx('عرض المزيد')}
            secondary
            onPress={() => void loadMore()}
            loading={loadingMore}
            icon={<Feather name="chevron-down" size={17} color={colors.secondaryForeground} />}
            testID="load-more-products"
          />
        ) : null}

        <View style={logicalStyle(styles.legend)}>
          <Text style={logicalStyle([styles.legendText, { color: colors.mutedForeground }])}>
            {tx('الأخضر: ثقة عالية من مصدر الشركة · الأصفر: راجع الملصق أو قيم تقريبية · الأحمر: ثقة منخفضة أو قيم ناقصة. القيم المجهولة لا تُعرض كصفر. البيانات من مجتمع Open Food Facts وليست اعتمادًا رسميًا.')}</Text>
          <View style={logicalStyle(styles.linkRow)}>
            <Pressable accessibilityRole="link" onPress={() => Linking.openURL(ODBL_URL)}>
              <Text style={logicalStyle([styles.legendLink, { color: colors.primary }])}>{tx('ترخيص ODbL')}</Text>
            </Pressable>
            <Pressable accessibilityRole="link" onPress={() => Linking.openURL(OPEN_FOOD_FACTS_URL)}>
              <Text style={logicalStyle([styles.legendLink, { color: colors.primary }])}>{tx('مصدر البيانات: Open Food Facts')}</Text>
            </Pressable>
          </View>
        </View>
        {draft.length > 0 ? <View style={logicalStyle({ height: 70 })} /> : null}
        </View>
      )}
      overlays={screenOverlays}
    />
  );
}

function useMacroWithAccount() {
  useUiLanguage();
  const macro = useMacro();
  return { ...macro, userSignedIn: macro.syncStatus !== 'local' };
}

function LinkChip({ icon, label, onPress, testID }: { icon: React.ComponentProps<typeof Feather>['name']; label: string; onPress: () => void; testID?: string }) {
  useUiLanguage();
  const colors = useColors();
  return (
    <Pressable onPress={onPress} testID={testID} style={logicalStyle(({ pressed }) => [styles.linkChip, { backgroundColor: colors.secondary, opacity: pressed ? 0.7 : 1 }])}>
      <Feather name={icon} size={14} color={colors.secondaryForeground} />
      <Text style={logicalStyle([styles.linkChipText, { color: colors.secondaryForeground }])}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'flex-end', gap: 5, paddingTop: 2 },
  title: { fontSize: 29, fontWeight: '800', letterSpacing: -0.5, textAlign: 'right' },
  subtitle: { fontSize: 13, lineHeight: 19, textAlign: 'right', writingDirection: 'rtl' },
  searchRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  searchBox: { flex: 1, flexDirection: 'row-reverse', alignItems: 'center', gap: 9, borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, minHeight: 54 },
  searchInput: { flex: 1, fontSize: 15, textAlign: 'right', writingDirection: 'rtl', paddingVertical: 10 },
  iconBtn: { width: 52, height: 52, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  segment: { flexDirection: 'row-reverse', borderRadius: 17, padding: 4, gap: 4 },
  segmentItem: { flex: 1, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 40, borderRadius: 12 },
  segmentText: { fontSize: 13, fontWeight: '800' },
  scopeRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  scopeLabel: { fontSize: 12 },
  scopeChip: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 7 },
  scopeText: { fontSize: 12, fontWeight: '800' },
  shortcutWrap: { gap: 10 },
  shortcutRow: { gap: 8, paddingVertical: 2 },
  shortcut: { alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 18, paddingVertical: 10, paddingHorizontal: 12, minWidth: 82 },
  shortcutIcon: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  shortcutText: { fontSize: 12, fontWeight: '700' },
  sectionLabel: { fontSize: 16, fontWeight: '800', textAlign: 'right' },
  hint: { fontSize: 12, lineHeight: 18, textAlign: 'right', writingDirection: 'rtl' },
  linkRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
  linkChip: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 9 },
  linkChipText: { fontSize: 12, fontWeight: '800' },
  resultHead: { gap: 3 },
  stateCard: { alignItems: 'center', gap: 10, paddingVertical: 24 },
  stateTitle: { fontSize: 16, fontWeight: '800', textAlign: 'center' },
  stateText: { fontSize: 13, lineHeight: 20, textAlign: 'center', writingDirection: 'rtl', maxWidth: 280 },
  notice: { fontSize: 13, lineHeight: 20, textAlign: 'right', writingDirection: 'rtl' },
  grid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10 },
  gridRow: { flexDirection: 'row-reverse', gap: 10, marginBottom: 10 },
  legend: { gap: 8, marginTop: 4 },
  legendText: { fontSize: 10, lineHeight: 16, textAlign: 'right', writingDirection: 'rtl' },
  legendLink: { fontSize: 11, fontWeight: '700' },
  toast: { position: 'absolute', alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, maxWidth: '86%' },
  toastText: { fontSize: 13, fontWeight: '700', textAlign: 'center' },
  draftBar: { position: 'absolute', left: 16, right: 16, flexDirection: 'row-reverse', alignItems: 'center', gap: 12, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 12 },
  draftCount: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  draftCountText: { fontSize: 14, fontWeight: '800' },
  draftTitle: { fontSize: 14, fontWeight: '800' },
  draftSub: { fontSize: 11, opacity: 0.9 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(20,24,20,0.45)' },
  sheet: { maxHeight: '92%', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 12 },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8 },
  closeBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  addMore: { fontSize: 13, fontWeight: '800' },
});
