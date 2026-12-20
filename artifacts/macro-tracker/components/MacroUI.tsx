import type React from 'react';
import { useId, type ReactNode } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
  type ListRenderItem,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useColors } from '@/hooks/useColors';
import { useI18n , logicalStyle} from '@/lib/i18n';
import { AppText as Text } from '@/components/AppTypography';

export function Page({
  children,
  scroll = true,
  keyboardAware = false,
  scrollRef,
}: {
  scrollRef?: React.RefObject<any>;
  children: ReactNode;
  scroll?: boolean;
  keyboardAware?: boolean;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;
  const contentContainerStyle = [
    styles.pageContent,
    { paddingTop: topInset + 14, paddingBottom: bottomInset + 112 },
  ];

  return (
    <View style={logicalStyle([styles.page, { backgroundColor: colors.background }])}>
      {scroll ? (
        keyboardAware ? (
          <KeyboardAwareScrollViewCompat
            scrollRef={scrollRef}
            bottomOffset={24}
            contentContainerStyle={contentContainerStyle}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            style={logicalStyle(styles.page)}
          >
            {children}
          </KeyboardAwareScrollViewCompat>
        ) : (
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={contentContainerStyle}
            contentInsetAdjustmentBehavior="automatic"
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            style={logicalStyle(styles.page)}
          >
            {children}
          </ScrollView>
        )
      ) : (
        <View style={logicalStyle(contentContainerStyle)}>{children}</View>
      )}
    </View>
  );
}

export function VirtualizedPage<ItemT>({
  data,
  renderItem,
  keyExtractor,
  extraData,
  ListHeaderComponent,
  ListFooterComponent,
  overlays,
}: {
  data: ItemT[];
  renderItem: ListRenderItem<ItemT>;
  keyExtractor: (item: ItemT, index: number) => string;
  extraData?: unknown;
  ListHeaderComponent?: React.ReactElement | null;
  ListFooterComponent?: React.ReactElement | null;
  overlays?: ReactNode;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;

  return (
    <View style={logicalStyle([styles.page, { backgroundColor: colors.background }])}>
      <FlatList
        data={data}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        extraData={extraData}
        ListHeaderComponent={ListHeaderComponent}
        ListFooterComponent={ListFooterComponent}
        contentContainerStyle={logicalStyle([
          styles.pageContent,
          { paddingTop: topInset + 14, paddingBottom: bottomInset + 112 },
        ])}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        showsVerticalScrollIndicator={false}
        removeClippedSubviews={Platform.OS === 'android'}
        initialNumToRender={2}
        maxToRenderPerBatch={3}
        updateCellsBatchingPeriod={50}
        windowSize={5}
      />
      {overlays}
    </View>
  );
}

export function Heading({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  const colors = useColors();
  const d = useI18n();
  const dir = { textAlign: d.textAlign, writingDirection: d.writingDirection } as const;
  return (
    <View style={logicalStyle([styles.heading, { alignItems: d.start }])}>
      <Text style={logicalStyle([styles.title, dir, { color: colors.foreground }])}>{title}</Text>
      {subtitle ? (
        <Text style={logicalStyle([styles.subtitle, dir, { color: colors.mutedForeground }])}>{subtitle}</Text>
      ) : null}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: object }) {
  const colors = useColors();
  return (
    <View
      style={logicalStyle([
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius, shadowColor: colors.foreground },
        style,
      ])}
    >
      {children}
    </View>
  );
}

export function ActionButton({
  title,
  onPress,
  icon,
  secondary = false,
  disabled = false,
  loading = false,
  testID,
}: {
  title: string;
  onPress: () => void;
  icon?: ReactNode;
  secondary?: boolean;
  disabled?: boolean;
  loading?: boolean;
  testID?: string;
}) {
  const colors = useColors();
  const { row } = useI18n();
  const reduceMotion = useReducedMotion();
  const bg = secondary ? colors.secondary : colors.primary;
  const fg = secondary ? colors.secondaryForeground : colors.primaryForeground;
  return (
    <Animated.View entering={reduceMotion ? undefined : FadeInDown.duration(240)}>
      <Pressable
        accessibilityRole="button"
        disabled={disabled || loading}
        accessibilityState={{ disabled: disabled || loading, busy: loading }}
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          onPress();
        }}
        testID={testID}
        style={logicalStyle(({ pressed }) => [
          styles.actionButton,
          { flexDirection: row },
          {
            backgroundColor: bg,
            borderRadius: Math.max(12, colors.radius - 4),
            opacity: disabled || loading ? 0.5 : pressed ? 0.88 : 1,
            transform: [{ scale: pressed && !disabled && !loading ? 0.985 : 1 }],
          },
        ])}
      >
        {loading ? <ActivityIndicator color={fg} /> : icon}
        <Text style={logicalStyle([styles.actionText, { color: fg }])}>{title}</Text>
      </Pressable>
    </Animated.View>
  );
}

export function Field({
  label,
  error,
  hint,
  ...props
}: TextInputProps & { label: string; error?: string; hint?: string }) {
  const colors = useColors();
  const d = useI18n();
  const labelId = useId();
  const dir = { textAlign: d.textAlign, writingDirection: d.writingDirection } as const;
  return (
    <View style={logicalStyle(styles.fieldWrap)}>
      <Text nativeID={labelId} style={logicalStyle([styles.fieldLabel, dir, { color: colors.foreground }])}>{label}</Text>
      <TextInput
        {...props}
        placeholderTextColor={props.placeholderTextColor ?? colors.mutedForeground}
        accessibilityLabel={props.accessibilityLabel ?? label}
        accessibilityLabelledBy={labelId}
        accessibilityHint={props.accessibilityHint ?? error ?? hint}
        style={logicalStyle([
          styles.input,
          dir,
          {
            backgroundColor: colors.card,
            borderColor: error ? colors.destructive : colors.input,
            borderRadius: Math.max(12, colors.radius - 4),
            color: colors.foreground,
          },
          props.style,
        ])}
      />
      {error ? (
        <Text accessibilityLiveRegion="polite" style={logicalStyle([styles.fieldNote, dir, { color: colors.destructive }])}>{error}</Text>
      ) : hint ? (
        <Text style={logicalStyle([styles.fieldNote, dir, { color: colors.mutedForeground }])}>{hint}</Text>
      ) : null}
    </View>
  );
}

export function MacroBar({
  label,
  value,
  goal,
  tint,
  unit,
}: {
  label: string;
  value: number;
  goal: number;
  tint: string;
  unit?: string;
}) {
  const colors = useColors();
  const d = useI18n();
  const shownUnit = unit ?? d.t('common.gram');
  const progress = goal > 0 ? Math.min(value / goal, 1) : 0;
  return (
    <View style={logicalStyle(styles.macroBarWrap)}>
      <View style={logicalStyle([styles.macroLabelLine, { flexDirection: d.row }])}>
        <Text style={logicalStyle([styles.macroLabel, { color: colors.foreground }])}>{label}</Text>
        <Text style={logicalStyle([styles.macroValue, { color: colors.mutedForeground }])}>
          {Math.round(value)} / {goal} {shownUnit}
        </Text>
      </View>
      <View style={logicalStyle([styles.track, { flexDirection: d.row, backgroundColor: colors.muted }])}>
        <View style={logicalStyle([styles.fill, { width: `${progress * 100}%`, backgroundColor: tint }])} />
      </View>
    </View>
  );
}

export function SmallTag({ label, active = false }: { label: string; active?: boolean }) {
  const colors = useColors();
  return (
    <View
      style={logicalStyle([
        styles.tag,
        {
          backgroundColor: active ? colors.accent : colors.muted,
          borderColor: active ? colors.accent : colors.border,
        },
      ])}
    >
      <Text style={logicalStyle({ color: active ? colors.accentForeground : colors.mutedForeground, fontSize: 12.5, fontWeight: '600' })}>
        {label}
      </Text>
    </View>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  const colors = useColors();
  const d = useI18n();
  return <Text style={logicalStyle([styles.sectionTitle, { textAlign: d.textAlign, writingDirection: d.writingDirection, color: colors.foreground }])}>{children}</Text>;
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  pageContent: { width: '100%', maxWidth: 1180, alignSelf: 'center', paddingHorizontal: 20, gap: 16 },
  heading: { alignItems: 'flex-end', gap: 6, marginBottom: 3 },
  title: { fontSize: 29, fontWeight: '800', letterSpacing: -0.5, textAlign: 'right', writingDirection: 'rtl' },
  subtitle: { fontSize: 14, lineHeight: 22, textAlign: 'right', writingDirection: 'rtl' },
  card: {
    borderWidth: 1,
    borderRadius: 24,
    padding: 18,
    shadowOpacity: 0.035,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 1,
  },
  actionButton: {
    minHeight: 52,
    borderRadius: 17,
    paddingHorizontal: 16,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  actionText: { fontSize: 15.5, fontWeight: '700', textAlign: 'center' },
  fieldWrap: { gap: 7 },
  fieldNote: { fontSize: 12.5, lineHeight: 18, textAlign: 'right', writingDirection: 'rtl' },
  fieldLabel: { fontSize: 13.5, fontWeight: '700', textAlign: 'right', writingDirection: 'rtl' },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    fontSize: 16,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  macroBarWrap: { gap: 8 },
  macroLabelLine: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' },
  macroLabel: { fontSize: 13, fontWeight: '700', textAlign: 'right' },
  macroValue: { fontSize: 12.5, textAlign: 'right' },
  track: { height: 8, borderRadius: 5, overflow: 'hidden', alignItems: 'flex-end', flexDirection: 'row-reverse' },
  fill: { height: 8, borderRadius: 5 },
  tag: { alignSelf: 'flex-start', paddingVertical: 5, paddingHorizontal: 10, borderRadius: 30, borderWidth: 1 },
  sectionTitle: { fontSize: 18, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
});
