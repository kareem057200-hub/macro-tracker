'use no memo';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText as Text } from '@/components/AppTypography';
import { useAuth } from '@clerk/expo';
import { useRouter } from 'expo-router';
import { Feather } from '@/components/SafeFeather';
import { useColors } from '@/hooks/useColors';
import { tx, logicalStyle, useUiLanguage } from '@/lib/i18n';

export function GuestBanner() {
  useUiLanguage();
  const { isSignedIn } = useAuth();
  const colors = useColors();
  const router = useRouter();

  if (isSignedIn !== false) return null;

  return (
    <View
      testID="guest-trial-banner"
      style={logicalStyle([
        styles.banner,
        { backgroundColor: colors.card, borderColor: colors.border },
      ])}
    >
      <View style={logicalStyle(styles.copy)}>
        <Feather name="shield" size={16} color={colors.primary} />
        <Text style={logicalStyle([styles.text, { color: colors.foreground }])}>
          {tx('تقدمك محفوظ على جهازك — أنشئ حسابك مجانًا عشان ما يضيع')}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/sign-up')}
        style={logicalStyle(({ pressed }) => [
          styles.cta,
          { backgroundColor: colors.primary, opacity: pressed ? 0.82 : 1 },
        ])}
        testID="guest-save-account"
      >
        <Text style={logicalStyle([styles.ctaText, { color: colors.primaryForeground }])}>
          {tx('أنشئ حسابًا مجانيًا')}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 12,
  },
  copy: { flex: 1, flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  text: { flex: 1, fontSize: 12, textAlign: 'right', lineHeight: 18 },
  cta: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10 },
  ctaText: { fontSize: 12, fontWeight: '700' },
});
