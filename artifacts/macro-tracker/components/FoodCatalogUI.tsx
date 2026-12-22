'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import { Feather } from '@/components/SafeFeather';
import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { AppText as Text } from '@/components/AppTypography';
import { useColors } from '@/hooks/useColors';
import type { FoodSearchProduct } from '@/lib/foods';

export function foodSourceLabel(food: FoodSearchProduct): string {
  if (food.source === 'manual') {
    if (food.nutritionConfidenceReason?.startsWith('مصدر ثانوي:')) {
      return tx('مصدر ثانوي');
    }
    if (food.nutritionConfidenceReason?.startsWith('مصدر رسمي جزئي:')) {
      return tx('موقع الشركة · ماكروز ناقصة');
    }
    if (food.sourceUrl && food.nutritionConfidenceReason?.startsWith('مصدر رسمي:')) {
      return tx('موقع الشركة الرسمي');
    }
    if (food.sourceId?.startsWith('saudi-market-catalog-2026-')) return tx('كتالوج المقاضي السعودي');
    return food.nutritionConfidenceReason?.startsWith('مساعدة الذكاء الاصطناعي:')
      ? tx('إدخال بمساعدة AI')
      : tx('إدخال يدوي');
  }
  if (food.source === 'USDA FoodData Central') return tx('مرجع USDA FoodData Central');
  return food.catalog === 'saudi' || food.marketCountry === 'Saudi Arabia'
    ? tx('Open Food Facts · السعودية')
    : tx('Open Food Facts · عالمي');
}

/** Market availability and origin are reported separately and never merged. */
export function foodMarketLabel(food: FoodSearchProduct): string {
  if (food.source !== 'Open Food Facts') return '';
  if (food.marketCountry === 'Saudi Arabia') return tx('متوفر في السعودية');
  if (food.marketCountries?.length) return tx('يباع في {0}', food.marketCountries[0]);
  return tx('سوق البيع غير محدد');
}

export function foodOriginLabel(food: FoodSearchProduct): string {
  if (food.source !== 'Open Food Facts' || !food.originCountries?.length) return '';
  return tx('بلد المنشأ: {0}', food.originCountries[0]);
}

export function basisLabel(food: FoodSearchProduct): string {
  if ('nutritionBasis' in food && food.nutritionBasis === 'serving') return food.serving || tx('حصة');
  return 'nutritionBasis' in food && food.nutritionBasis === '100ml' ? tx('100 مل') : tx('100 غ');
}

export function confidenceMeta(food: FoodSearchProduct, colors: ReturnType<typeof useColors>) {
  const confidence = food.nutritionConfidence ?? (food.source === 'manual' ? 'manual' : 'medium');
  const aiAssistedManual = food.source === 'manual' && Boolean(food.nutritionConfidence);
  const confirmedManual = aiAssistedManual
    && confidence === 'high'
    && !food.nutritionIsApproximate
    && (
      food.nutritionConfidenceReason?.startsWith('بحث ويب موثق:')
      || food.nutritionConfidenceReason?.startsWith('مساعدة الذكاء الاصطناعي:')
    );
  const label = food.nutritionComplete === false
    ? tx('ماكروز ناقصة')
    : aiAssistedManual && confidence === 'low'
      ? tx('تقدير AI · منخفض')
      : aiAssistedManual && confidence === 'medium'
        ? tx('قراءة AI · تحقق')
        : confidence === 'high'
          ? food.source === 'USDA FoodData Central'
            ? tx('مؤكد · مرجع USDA')
            : confirmedManual
              ? tx('مؤكد')
              : tx('ثقة عالية · مصدر الشركة')
          : confidence === 'medium'
            ? tx('ثقة متوسطة · راجع الملصق')
            : confidence === 'low'
              ? tx('ثقة منخفضة')
              : tx('إدخال يدوي');
  const icon = confidence === 'high' ? 'check-circle' : confidence === 'medium' ? 'alert-triangle' : confidence === 'low' ? 'alert-circle' : 'edit-3';
  const tint = food.nutritionComplete === false || confidence === 'low'
    ? colors.destructive
    : confidence === 'high'
      ? colors.protein
      : confidence === 'medium'
        ? colors.carbs
        : colors.mutedForeground;
  return { label, icon: icon as 'check-circle' | 'alert-triangle' | 'alert-circle' | 'edit-3', tint };
}

export function isConfirmedFood(food: FoodSearchProduct) {
  if (food.nutritionComplete === false || food.nutritionConfidence !== 'high' || food.nutritionIsApproximate) return false;
  if (food.source === 'USDA FoodData Central') return true;
  return food.source === 'manual'
    && (
      food.nutritionConfidenceReason?.startsWith('مصدر رسمي:')
      ||
      food.nutritionConfidenceReason?.startsWith('بحث ويب موثق:')
      || food.nutritionConfidenceReason?.startsWith('مساعدة الذكاء الاصطناعي:')
    );
}

export function ConfidenceBadge({ food, compact = false }: { food: FoodSearchProduct; compact?: boolean }) {
  useUiLanguage();
  const colors = useColors();
  const meta = confidenceMeta(food, colors);
  return (
    <View style={logicalStyle([styles.badge, { backgroundColor: colors.muted }])}>
      <Feather name={meta.icon} size={11} color={meta.tint} />
      <Text numberOfLines={1} style={logicalStyle([styles.badgeText, { color: meta.tint }])}>
        {compact ? meta.label.split(' · ')[0] : meta.label}
      </Text>
    </View>
  );
}

export function ProductImage({ uri, size, radius = 14 }: { uri?: string; size: number | '100%'; radius?: number }) {
  useUiLanguage();
  const colors = useColors();
  const [failed, setFailed] = useState(false);
  const box = { width: size, height: size === '100%' ? undefined : size, aspectRatio: size === '100%' ? 1.25 : undefined, borderRadius: radius };
  if (!uri || failed) {
    return (
      <View style={logicalStyle([box, styles.placeholder, { backgroundColor: colors.secondary }])} accessibilityLabel={tx('لا توجد صورة للمنتج')}>
        <Feather name="package" size={22} color={colors.secondaryForeground} />
        <Text style={logicalStyle([styles.placeholderText, { color: colors.secondaryForeground }])}>{tx('بدون صورة')}</Text>
      </View>
    );
  }
  return (
    <Image
      source={{ uri }}
      onError={() => setFailed(true)}
      style={logicalStyle([box, { backgroundColor: colors.muted }])}
      resizeMode="cover"
    />
  );
}

export function FavoriteButton({
  active,
  onPress,
  testID,
  size = 34,
}: {
  active: boolean;
  onPress: () => void;
  testID?: string;
  size?: number;
}) {
  useUiLanguage();
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={active ? tx('إزالة من المفضلة') : tx('إضافة إلى المفضلة')}
      accessibilityState={{ selected: active }}
      hitSlop={8}
      onPress={onPress}
      testID={testID}
      style={logicalStyle(({ pressed }) => [
        styles.favButton,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: active ? colors.primary : colors.card, borderColor: active ? colors.primary : colors.border, opacity: pressed ? 0.7 : 1 },
      ])}
    >
      <Feather name="heart" size={size * 0.45} color={active ? colors.primaryForeground : colors.mutedForeground} />
    </Pressable>
  );
}

export function ProductTile({
  food,
  favorite,
  onPress,
  onToggleFavorite,
  caption,
}: {
  food: FoodSearchProduct;
  favorite: boolean;
  onPress: () => void;
  onToggleFavorite: () => void;
  caption?: string;
}) {
  useUiLanguage();
  const colors = useColors();
  const incomplete = food.nutritionComplete === false;
  return (
    <View style={logicalStyle([styles.tile, { backgroundColor: colors.card, borderColor: colors.border }])}>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tx('تفاصيل {0}', food.name)}
      onPress={onPress}
      testID={`food-result-${food.id}`}
      style={logicalStyle(({ pressed }) => [{ gap: 8, opacity: pressed ? 0.85 : 1 }])}
    >
      <View>
        <ProductImage uri={food.image} size="100%" radius={14} />
      </View>
      <View style={logicalStyle(styles.tileBody)}>
        <Text numberOfLines={2} style={logicalStyle([styles.tileName, { color: colors.foreground }])}>{food.name}</Text>
        <Text numberOfLines={1} style={logicalStyle([styles.tileBrand, { color: colors.mutedForeground }])}>{food.brand || tx('علامة غير مذكورة')}</Text>
        {incomplete ? (
          <View style={logicalStyle({ gap: 3 })}>
            <Text numberOfLines={2} style={logicalStyle([styles.tileMissing, { color: colors.destructive }])}>{tx('قيم ناقصة · أكملها من الملصق')}</Text>
            {food.calories !== undefined ? (
              <Text numberOfLines={1} style={logicalStyle([styles.tileBrand, { color: colors.mutedForeground }])}>
                {food.nutritionIsApproximate ? '≈ ' : ''}{food.calories} {tx('سعرة / ')}{basisLabel(food)}
              </Text>
            ) : null}
          </View>
        ) : (
          <View style={logicalStyle(styles.tileKcalRow)}>
            <Text style={logicalStyle([styles.tileKcal, { color: colors.primary }])}>
              {food.nutritionIsApproximate ? '≈' : ''}{food.calories}
            </Text>
            <Text style={logicalStyle([styles.tileUnit, { color: colors.mutedForeground }])}>{tx('سعرة / ')}{basisLabel(food)}</Text>
          </View>
        )}
        <ConfidenceBadge food={food} compact />
        {!incomplete ? (
          <Text style={logicalStyle([styles.tileBrand, { color: colors.mutedForeground }])}>
            {tx('ب ')}{food.protein} {tx(' · ك ')}{food.carbs} {tx(' · د ')}{food.fat} {tx(' غ')}</Text>
        ) : null}
        <Text style={logicalStyle([styles.tileBrand, { color: colors.mutedForeground }])}>{foodSourceLabel(food)}</Text>
        {caption ? <Text numberOfLines={1} style={logicalStyle([styles.tileCaption, { color: colors.mutedForeground }])}>{caption}</Text> : null}
      </View>
    </Pressable>
      <View style={logicalStyle(styles.tileFav)}>
        <FavoriteButton active={favorite} onPress={onToggleFavorite} size={34} testID={`favorite-toggle-${food.id}`} />
      </View>
    </View>
  );
}

export function TileSkeleton() {
  useUiLanguage();
  const colors = useColors();
  return (
    <View style={logicalStyle([styles.tile, { backgroundColor: colors.card, borderColor: colors.border }])}>
      <View style={logicalStyle({ width: '100%', aspectRatio: 1.25, borderRadius: 14, backgroundColor: colors.muted })} />
      <View style={logicalStyle(styles.tileBody)}>
        <View style={logicalStyle([styles.skelLine, { width: '85%', backgroundColor: colors.muted }])} />
        <View style={logicalStyle([styles.skelLine, { width: '55%', backgroundColor: colors.muted }])} />
        <View style={logicalStyle([styles.skelLine, { width: '40%', height: 14, backgroundColor: colors.muted }])} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { flexDirection: 'row-reverse', alignItems: 'center', alignSelf: 'flex-end', gap: 4, paddingVertical: 3, paddingHorizontal: 7, borderRadius: 20, maxWidth: '100%' },
  badgeText: { fontSize: 10, fontWeight: '800' },
  placeholder: { alignItems: 'center', justifyContent: 'center', gap: 4 },
  placeholderText: { fontSize: 10, fontWeight: '700' },
  favButton: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  tile: { flexBasis: '47%', flexGrow: 1, maxWidth: '50%', borderWidth: 1, borderRadius: 20, padding: 8, gap: 8 },
  tileFav: { position: 'absolute', top: 14, left: 14 },
  tileBody: { alignItems: 'flex-end', gap: 4, paddingHorizontal: 2, paddingBottom: 2 },
  tileName: { fontSize: 13, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl', lineHeight: 18 },
  tileBrand: { fontSize: 11, textAlign: 'right' },
  tileKcalRow: { flexDirection: 'row-reverse', alignItems: 'baseline', gap: 4 },
  tileKcal: { fontSize: 18, fontWeight: '800' },
  tileUnit: { fontSize: 10 },
  tileMissing: { fontSize: 11, fontWeight: '700', textAlign: 'right', writingDirection: 'rtl' },
  tileCaption: { fontSize: 10, textAlign: 'right' },
  skelLine: { height: 10, borderRadius: 5, alignSelf: 'flex-end' },
});
