import React from 'react';
import { Linking, Text, View } from 'react-native';
import { tx, logicalStyle } from '@/lib/i18n';
import { useColors } from '@/hooks/useColors';

export function LegalLinks() {
  const colors = useColors();
  const link = (label: string, url: string) => (
    <Text accessibilityRole="link" onPress={() => { void Linking.openURL(url).catch(() => undefined); }}
      style={{ color: colors.primary, fontSize: 12, textDecorationLine: 'underline' }}>{label}</Text>
  );
  return (
    <View style={logicalStyle({ flexDirection: 'row-reverse', justifyContent: 'center', gap: 14, paddingTop: 10 })}>
      {link(tx('سياسة الخصوصية'), 'https://njaarjeedamalm.blogspot.com/2026/10/blog-post.html')}
      {link(tx('شروط الاستخدام'), 'https://njaarjeedamalm.blogspot.com/2026/12/blog-post.html')}
    </View>
  );
}
