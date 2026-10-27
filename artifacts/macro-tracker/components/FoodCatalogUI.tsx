import { Feather } from '@/components/SafeFeather';
import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useColors } from '@/hooks/useColors';
import type { FoodSearchProduct } from '@/lib/foods';

export function foodSourceLabel(food: FoodSearchProduct): string {
  if (food.source === 'manual') {
    return food.nutritionConfidenceReason?.startsWith('مساعدة الذكاء الاصطناعي:')
      ? 'إدخال بمساعدة AI'
      : 'إدخال يدوي';
  }
  return food.catalog === 'saudi' || food.marketCountry === 'Saudi Arabia'
    ? 'Open Food Facts · السعودية'
    : 'Open Food Facts · عالمي';
}

/** Market availability and origin are reported separately and never merged. */
export function foodMarketLabel(food: FoodSearchProduct): string {
  if (food.source === 'manual') return '';
  if (food.marketCountry === 'Saudi Arabia') return 'متوفر في السعودية';
  if (food.marketCountries?.length) return `يباع في ${food.marketCountries[0]}`;
  return 'سوق البيع غير محدد';
}

export function foodOriginLabel(food: FoodSearchProduct): string {
  if (food.source === 'manual' || !food.originCountries?.length) return '';
  return `بلد المنشأ: ${food.originCountries[0]}`;
}

export function basisLabel(food: FoodSearchProduct): string {
  return 'nutritionBasis' in food && food.nutritionBasis === '100ml' ? '100 مل' : '100 غ';
}

export function confidenceMeta(food: FoodSearchProduct, colors: ReturnType<typeof useColors>) {
  const confidence = food.nutritionConfidence ?? (food.source === 'manual' ? 'manual' : 'medium');
  const aiAssistedManual = food.source === 'manual' && Boolean(food.nutritionConfidence);
  const label = food.nutritionComplete === false
    ? 'ماكروز ناقصة'
    : aiAssistedManual && confidence === 'low'
      ? 'تقدير AI · منخفض'
      : aiAssistedManual && confidence === 'medium'
        ? 'قراءة AI · تحقق'
        : confidence === 'high'
          ? 'ثقة عالية · مصدر الشركة'
          : confidence === 'medium'
            ? 'ثقة متوسطة · راجع الملصق'
            : confidence === 'low'
              ? 'ثقة منخفضة'
              : 'إدخال يدوي';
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

export function ConfidenceBadge({ food, compact = false }: { food: FoodSearchProduct; compact?: boolean }) {
  const colors = useColors();
  const meta = confidenceMeta(food, colors);
  return (
    <View style={[styles.badge, { backgroundColor: colors.muted }]}>
      <Feather name={meta.icon} size={11} color={meta.tint} />
      <Text numberOfLines={1} style={[styles.badgeText, { color: meta.tint }]}>
        {compact ? meta.label.split(' · ')[0] : meta.label}
      </Text>
    </View>
  );
}

export function ProductImage({ uri, size, radius = 14 }: { uri?: string; size: number | '100%'; radius?: number }) {
  const colors = useColors();
  const [failed, setFailed] = useState(false);
  const box = { width: size, height: size === '100%' ? undefined : size, aspectRatio: size === '100%' ? 1.25 : undefined, borderRadius: radius };
  if (!uri || failed) {
    return (
      <View style={[box, styles.placeholder, { backgroundColor: colors.secondary }]} accessibilityLabel="لا توجد صورة للمنتج">
        <Feather name="package" size={22} color={colors.secondaryForeground} />
        <Text style={[styles.placeholderText, { color: colors.secondaryForeground }]}>بدون صورة</Text>
      </View>
    );
  }
  return (
    <Image
      source={{ uri }}
      onError={() => setFailed(true)}
      style={[box, { backgroundColor: colors.muted }]}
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
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={active ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
      accessibilityState={{ selected: active }}
      hitSlop={8}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.favButton,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: active ? colors.primary : colors.card, borderColor: active ? colors.primary : colors.border, opacity: pressed ? 0.7 : 1 },
      ]}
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
  const colors = useColors();
  const incomplete = food.nutritionComplete === false;
  return (
    <View style={[styles.tile, { backgroundColor: colors.card, borderColor: colors.border }]}>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`تفاصيل ${food.name}`}
      onPress={onPress}
      testID={`food-result-${food.id}`}
      style={({ pressed }) => [{ gap: 8, opacity: pressed ? 0.85 : 1 }]}
    >
      <View>
        <ProductImage uri={food.image} size="100%" radius={14} />
      </View>
      <View style={styles.tileBody}>
        <Text numberOfLines={2} style={[styles.tileName, { color: colors.foreground }]}>{food.name}</Text>
        <Text numberOfLines={1} style={[styles.tileBrand, { color: colors.mutedForeground }]}>{food.brand || 'علامة غير مذكورة'}</Text>
        {incomplete ? (
          <Text numberOfLines={2} style={[styles.tileMissing, { color: colors.destructive }]}>قيم ناقصة · أكملها من الملصق</Text>
        ) : (
          <View style={styles.tileKcalRow}>
            <Text style={[styles.tileKcal, { color: colors.primary }]}>
              {food.nutritionIsApproximate ? '≈' : ''}{food.calories}
            </Text>
            <Text style={[styles.tileUnit, { color: colors.mutedForeground }]}>سعرة / {basisLabel(food)}</Text>
          </View>
        )}
        <ConfidenceBadge food={food} compact />
        {!incomplete ? (
          <Text style={[styles.tileBrand, { color: colors.mutedForeground }]}>
            ب {food.protein} · ك {food.carbs} · د {food.fat} غ
          </Text>
        ) : null}
        <Text style={[styles.tileBrand, { color: colors.mutedForeground }]}>{foodSourceLabel(food)}</Text>
        {caption ? <Text numberOfLines={1} style={[styles.tileCaption, { color: colors.mutedForeground }]}>{caption}</Text> : null}
      </View>
    </Pressable>
      <View style={styles.tileFav}>
        <FavoriteButton active={favorite} onPress={onToggleFavorite} size={34} testID={`favorite-toggle-${food.id}`} />
      </View>
    </View>
  );
}

export function TileSkeleton() {
  const colors = useColors();
  return (
    <View style={[styles.tile, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={{ width: '100%', aspectRatio: 1.25, borderRadius: 14, backgroundColor: colors.muted }} />
      <View style={styles.tileBody}>
        <View style={[styles.skelLine, { width: '85%', backgroundColor: colors.muted }]} />
        <View style={[styles.skelLine, { width: '55%', backgroundColor: colors.muted }]} />
        <View style={[styles.skelLine, { width: '40%', height: 14, backgroundColor: colors.muted }]} />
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
