import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Feather } from '@/components/SafeFeather';
import { AppText as Text } from '@/components/AppTypography';
import { useColors } from '@/hooks/useColors';
import { logicalStyle, tx, useUiLanguage } from '@/lib/i18n';

type QuickAddSheetProps = {
  visible: boolean;
  onClose: () => void;
};

type TileProps = {
  icon: React.ComponentProps<typeof Feather>['name'];
  title: string;
  subtitle: string;
  aiBadge?: boolean;
  newBadge?: boolean;
  onPress: () => void;
  testID: string;
  wide?: boolean;
};

function SheetTile({
  icon,
  title,
  subtitle,
  aiBadge,
  newBadge,
  onPress,
  testID,
  wide,
}: TileProps) {
  const colors = useColors();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      testID={testID}
      onPress={onPress}
      style={logicalStyle(({ pressed }) => [
        wide ? styles.wideTile : styles.squareTile,
        {
          backgroundColor: colors.secondary,
          borderColor: colors.border,
          opacity: pressed ? 0.78 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
      ])}
    >
      {aiBadge ? (
        <View
          style={logicalStyle([
            styles.aiBadge,
            { backgroundColor: colors.accent, borderColor: colors.border },
          ])}
        >
          <Feather name="zap" size={10} color={colors.accentForeground} />
        </View>
      ) : null}

      {newBadge ? (
        <View
          style={logicalStyle([
            styles.newBadge,
            { backgroundColor: colors.primary },
          ])}
        >
          <Text
            style={logicalStyle([
              styles.newBadgeText,
              { color: colors.primaryForeground },
            ])}
          >
            {tx('جديد')}
          </Text>
        </View>
      ) : null}

      <View
        style={logicalStyle([
          styles.iconCircle,
          { backgroundColor: colors.card, borderColor: colors.border },
        ])}
      >
        <Feather name={icon} size={wide ? 20 : 21} color={colors.primary} />
      </View>

      <View style={logicalStyle(wide ? styles.wideCopy : styles.squareCopy)}>
        <Text
          numberOfLines={1}
          style={logicalStyle([
            styles.tileTitle,
            wide ? styles.textRight : styles.textCenter,
            { color: colors.foreground },
          ])}
        >
          {title}
        </Text>
        <Text
          numberOfLines={2}
          style={logicalStyle([
            styles.tileSubtitle,
            wide ? styles.textRight : styles.textCenter,
            { color: colors.mutedForeground },
          ])}
        >
          {subtitle}
        </Text>
      </View>
    </Pressable>
  );
}

export function QuickAddSheet({ visible, onClose }: QuickAddSheetProps) {
  useUiLanguage();
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const navigate = (action: () => void) => {
    Haptics.selectionAsync().catch(() => {});
    onClose();
    requestAnimationFrame(action);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={logicalStyle(styles.overlay)}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tx('إغلاق قائمة الإضافة السريعة')}
          style={logicalStyle(styles.backdrop)}
          onPress={onClose}
        />

        <View
          style={logicalStyle([
            styles.sheet,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              paddingBottom: Math.max(insets.bottom + 14, 24),
            },
          ])}
        >
          <View
            style={logicalStyle([
              styles.handle,
              { backgroundColor: colors.border },
            ])}
          />

          <View style={logicalStyle(styles.headerRow)}>
            <Text
              style={logicalStyle([
                styles.sectionTitle,
                { color: colors.foreground },
              ])}
            >
              {tx('سجّل وجبة جديدة')}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tx('إغلاق')}
              onPress={onClose}
              hitSlop={10}
              testID="quick-add-close"
              style={logicalStyle([
                styles.closeButton,
                { backgroundColor: colors.muted },
              ])}
            >
              <Feather name="x" size={18} color={colors.foreground} />
            </Pressable>
          </View>

          <View style={logicalStyle(styles.rowThree)}>
            <SheetTile
              icon="camera"
              title={tx('صورة')}
              subtitle={tx('صوّر وجبتك')}
              aiBadge
              testID="quick-add-photo"
              onPress={() =>
                navigate(() =>
                  router.push({
                    pathname: '/quick-food',
                    params: { mode: 'photo' },
                  }),
                )
              }
            />
            <SheetTile
              icon="mic"
              title={tx('صوت')}
              subtitle={tx('صف وجبتك')}
              aiBadge
              testID="quick-add-voice"
              onPress={() =>
                navigate(() =>
                  router.push({
                    pathname: '/quick-food',
                    params: { mode: 'voice' },
                  }),
                )
              }
            />
            <SheetTile
              icon="edit-3"
              title={tx('نص')}
              subtitle={tx('اكتب وجبتك')}
              aiBadge
              testID="quick-add-text"
              onPress={() =>
                navigate(() =>
                  router.push({
                    pathname: '/quick-food',
                    params: { mode: 'text' },
                  }),
                )
              }
            />
          </View>

          <View style={logicalStyle(styles.rowTwo)}>
            <SheetTile
              wide
              icon="maximize"
              title={tx('صوّر الباركود')}
              subtitle={tx('للمنتجات المعلبة')}
              testID="quick-add-barcode"
              onPress={() => navigate(() => router.push('/scan'))}
            />
            <SheetTile
              wide
              icon="search"
              title={tx('بحث')}
              subtitle={tx('منتجات ومطاعم بالاسم')}
              newBadge
              testID="quick-add-search"
              onPress={() => navigate(() => router.push('/(tabs)/search'))}
            />
          </View>

          <Text
            style={logicalStyle([
              styles.collectionTitle,
              { color: colors.foreground },
            ])}
          >
            {tx('من مجموعتك')}
          </Text>

          <View style={logicalStyle(styles.rowThree)}>
            <SheetTile
              icon="heart"
              title={tx('منتجاتي')}
              subtitle={tx('المنتجات المحفوظة')}
              testID="quick-add-favorites"
              onPress={() =>
                navigate(() =>
                  router.push({
                    pathname: '/(tabs)/search',
                    params: { view: 'favorites' },
                  }),
                )
              }
            />
            <SheetTile
              icon="book-open"
              title={tx('وجباتي')}
              subtitle={tx('وصفات محفوظة')}
              testID="quick-add-recipes"
              onPress={() => navigate(() => router.push('/recipes'))}
            />
            <SheetTile
              icon="clock"
              title={tx('السجل')}
              subtitle={tx('وجبات سابقة')}
              testID="quick-add-history"
              onPress={() => navigate(() => router.push('/(tabs)/history'))}
            />
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tx('تعرف القيم الغذائية؟ أدخلها يدوياً')}
            testID="quick-add-manual"
            onPress={() => navigate(() => router.push('/manual-food'))}
            style={logicalStyle(({ pressed }) => [
              styles.manualLink,
              {
                borderColor: colors.border,
                backgroundColor: colors.background,
                opacity: pressed ? 0.72 : 1,
              },
            ])}
          >
            <Text
              style={logicalStyle([
                styles.manualLinkMuted,
                { color: colors.mutedForeground },
              ])}
            >
              {tx('تعرف القيم الغذائية؟ ')}
              <Text
                style={logicalStyle([
                  styles.manualLinkStrong,
                  { color: colors.primary },
                ])}
              >
                {tx('أدخلها يدوياً')}
              </Text>
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(15, 23, 18, 0.48)',
  },
  backdrop: {
    flex: 1,
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 10,
    gap: 12,
  },
  handle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 4,
  },
  headerRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'right',
  },
  collectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'right',
    marginTop: 4,
  },
  closeButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowThree: {
    flexDirection: 'row-reverse',
    gap: 9,
  },
  rowTwo: {
    flexDirection: 'row-reverse',
    gap: 9,
  },
  squareTile: {
    flex: 1,
    minHeight: 108,
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 13,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    position: 'relative',
  },
  wideTile: {
    flex: 1,
    minHeight: 74,
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 12,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
    position: 'relative',
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  squareCopy: {
    alignItems: 'center',
    gap: 2,
  },
  wideCopy: {
    flex: 1,
    alignItems: 'flex-end',
    gap: 2,
  },
  tileTitle: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  tileSubtitle: {
    fontSize: 11,
    lineHeight: 15,
  },
  textCenter: {
    textAlign: 'center',
  },
  textRight: {
    textAlign: 'right',
  },
  aiBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newBadge: {
    position: 'absolute',
    top: -6,
    left: 10,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 9,
    zIndex: 2,
  },
  newBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  manualLink: {
    marginTop: 4,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  manualLinkMuted: {
    fontSize: 13,
    textAlign: 'center',
  },
  manualLinkStrong: {
    fontSize: 13,
    fontWeight: '800',
  },
});
