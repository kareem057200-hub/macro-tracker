'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import React, { type ReactNode } from 'react';
import { Feather } from '@/components/SafeFeather';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { appFont } from '@/lib/typography';

export function AccountAuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  useUiLanguage();
  const colors = useColors();
  return (
    <SafeAreaView style={logicalStyle([styles.safe, { backgroundColor: colors.background }])}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={logicalStyle(styles.brand)}>
          <View style={logicalStyle([styles.logo, { backgroundColor: colors.primary }])}>
            <Feather name="activity" size={22} color={colors.primaryForeground} />
          </View>
          <Text style={logicalStyle([styles.brandName, { color: colors.foreground }])}>{tx('ماكروز')}</Text>
          <Text style={logicalStyle([styles.brandTag, { color: colors.mutedForeground }])}>{tx('صحتك، بمتابعتك')}</Text>
        </View>

        <View style={logicalStyle([styles.card, { backgroundColor: colors.card, borderColor: colors.border, shadowColor: colors.foreground }])}>
          <Text style={logicalStyle([styles.title, { color: colors.foreground }])}>{title}</Text>
          <Text style={logicalStyle([styles.subtitle, { color: colors.mutedForeground }])}>{subtitle}</Text>
          {children}
        </View>

        <Text style={logicalStyle([styles.privacy, { color: colors.mutedForeground }])}>
          {tx('حسابك يحفظ بيانات التتبع لتستعيدها عند تغيير جهازك.')}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

export function authStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
  fieldGroup: { gap: 7 },
  label: { color: colors.foreground, fontFamily: appFont('bold'), fontSize: 13, textAlign: 'right' },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: 14,
    backgroundColor: colors.card,
    color: colors.foreground,
    paddingHorizontal: 15,
    fontFamily: appFont('regular'),
    fontSize: 15,
  },
  button: {
    minHeight: 52,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
  },
  buttonText: { color: colors.primaryForeground, fontFamily: appFont('bold'), fontSize: 15 },
  disabledButton: {
    backgroundColor: colors.muted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  disabledButtonText: { color: colors.mutedForeground },
  guestButton: {
    minHeight: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  guestButtonText: { color: colors.foreground, fontFamily: appFont('bold'), fontSize: 13 },
  secondaryButton: {
    minHeight: 50,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row-reverse',
    gap: 9,
    paddingHorizontal: 16,
  },
  secondaryButtonText: { color: colors.foreground, fontFamily: appFont('bold'), fontSize: 14 },
  error: {
    color: colors.destructive,
    backgroundColor: colors.muted,
    borderRadius: 12,
    padding: 11,
    fontSize: 12,
    textAlign: 'right',
    lineHeight: 19,
    fontFamily: appFont('regular'),
  },
  helper: { color: colors.mutedForeground, fontFamily: appFont('regular'), fontSize: 12, textAlign: 'right', lineHeight: 18 },
  separator: { color: colors.mutedForeground, fontFamily: appFont('regular'), textAlign: 'center', fontSize: 12 },
  linkRow: { flexDirection: 'row-reverse', justifyContent: 'center', gap: 5, marginTop: 4 },
  linkText: { color: colors.mutedForeground, fontFamily: appFont('regular'), fontSize: 13 },
  linkAction: { color: colors.primary, fontFamily: appFont('bold'), fontSize: 13 },
  });
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingVertical: 28,
    gap: 22,
  },
  brand: { alignItems: 'center', gap: 6 },
  logo: {
    width: 54,
    height: 54,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 3,
  },
  brandName: { fontFamily: appFont('bold'), fontSize: 22 },
  brandTag: { fontFamily: appFont('regular'), fontSize: 12 },
  card: {
    borderRadius: 24,
    padding: 22,
    gap: 16,
    borderWidth: 1,
    borderColor: 'transparent',
    shadowColor: '#20231e',
    shadowOpacity: 0.06,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 9 },
    elevation: 2,
  },
  title: { fontFamily: appFont('bold'), fontSize: 22, textAlign: 'right' },
  subtitle: { fontFamily: appFont('regular'), fontSize: 13, textAlign: 'right', lineHeight: 20 },
  privacy: { fontFamily: appFont('regular'), fontSize: 11, textAlign: 'center', lineHeight: 17 },
});
