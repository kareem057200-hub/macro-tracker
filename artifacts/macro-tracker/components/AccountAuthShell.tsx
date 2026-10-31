'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import React, { type ReactNode } from 'react';
import { Feather } from '@/components/SafeFeather';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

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
  return (
    <SafeAreaView style={logicalStyle(styles.safe)}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={logicalStyle(styles.brand)}>
          <View style={logicalStyle(styles.logo)}>
            <Feather name="activity" size={22} color="#FFFFFF" />
          </View>
          <Text style={logicalStyle(styles.brandName)}>{tx('ماكروز')}</Text>
          <Text style={logicalStyle(styles.brandTag)}>{tx('صحتك، بمتابعتك')}</Text>
        </View>

        <View style={logicalStyle(styles.card)}>
          <Text style={logicalStyle(styles.title)}>{title}</Text>
          <Text style={logicalStyle(styles.subtitle)}>{subtitle}</Text>
          {children}
        </View>

        <Text style={logicalStyle(styles.privacy)}>
          {tx('حسابك يحفظ بيانات التتبع لتستعيدها عند تغيير جهازك.')}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

export const authStyles = StyleSheet.create({
  fieldGroup: { gap: 7 },
  label: { color: '#26352B', fontSize: 13, fontWeight: '700', textAlign: 'right' },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: '#DDE4DC',
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    color: '#19271D',
    paddingHorizontal: 15,
    fontSize: 15,
  },
  button: {
    minHeight: 52,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#227A4A',
    paddingHorizontal: 16,
  },
  buttonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  secondaryButton: {
    minHeight: 50,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#DDE4DC',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row-reverse',
    gap: 9,
    paddingHorizontal: 16,
  },
  secondaryButtonText: { color: '#26352B', fontSize: 14, fontWeight: '700' },
  error: {
    color: '#B42318',
    backgroundColor: '#FFF1F0',
    borderRadius: 12,
    padding: 11,
    fontSize: 12,
    textAlign: 'right',
    lineHeight: 19,
  },
  helper: { color: '#718076', fontSize: 12, textAlign: 'right', lineHeight: 18 },
  separator: { color: '#8B978E', textAlign: 'center', fontSize: 12 },
  linkRow: { flexDirection: 'row-reverse', justifyContent: 'center', gap: 5, marginTop: 4 },
  linkText: { color: '#6D7A70', fontSize: 13 },
  linkAction: { color: '#227A4A', fontSize: 13, fontWeight: '800' },
});

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F6F1' },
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
    backgroundColor: '#227A4A',
    marginBottom: 3,
  },
  brandName: { color: '#1B2A1F', fontSize: 22, fontWeight: '900' },
  brandTag: { color: '#748176', fontSize: 12 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 22,
    gap: 16,
    borderWidth: 1,
    borderColor: '#E7ECE5',
    shadowColor: '#193522',
    shadowOpacity: 0.06,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 9 },
    elevation: 2,
  },
  title: { color: '#1B2A1F', fontSize: 22, fontWeight: '900', textAlign: 'right' },
  subtitle: { color: '#748176', fontSize: 13, textAlign: 'right', lineHeight: 20 },
  privacy: { color: '#869187', fontSize: 11, textAlign: 'center', lineHeight: 17 },
});
