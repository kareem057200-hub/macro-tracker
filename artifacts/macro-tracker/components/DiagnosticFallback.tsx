'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { startupDiagnostic } from '@/lib/startup-diagnostic';
import palette from '@/constants/colors';

const colors = palette.dark;

/** Deliberately independent of auth, theme, icons, fonts and safe-area providers. */
export function DiagnosticFallback({ error, resetError }: {
  error: Error;
  resetError: () => void;
}) {
  useUiLanguage();
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={logicalStyle(styles.title)}>{tx('تعذّر بدء التطبيق')}</Text>
      <Text style={logicalStyle(styles.text)}>{tx('نسخة تشخيصية للاختبار فقط. أرسل صورة هذه الشاشة لتحديد نوع الخطأ.')}</Text>
      <Text selectable style={logicalStyle(styles.code)}>{startupDiagnostic(error)}</Text>
      <Text style={logicalStyle(styles.text)}>{tx('لا تعرض هذه الشاشة نص الخطأ الخام أو بيانات حسابك.')}</Text>
      <Pressable accessibilityRole="button" onPress={resetError} style={logicalStyle(styles.button)}>
        <Text style={logicalStyle(styles.label)}>{tx('إعادة المحاولة')}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', padding: 32, backgroundColor: colors.background, gap: 24 },
  title: { color: colors.foreground, fontSize: 24, textAlign: 'center' },
  text: { color: colors.foreground, fontSize: 16, textAlign: 'center', lineHeight: 26 },
  code: { color: colors.foreground, fontSize: 18, textAlign: 'center', lineHeight: 30 },
  button: { padding: 18, backgroundColor: colors.primary, borderRadius: 10 },
  label: { color: colors.primaryForeground, fontSize: 16, textAlign: 'center' },
});
