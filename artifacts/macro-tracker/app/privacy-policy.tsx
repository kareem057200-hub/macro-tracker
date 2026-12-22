'use no memo';
import React from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@/components/SafeFeather';
import { AppText as Text } from '@/components/AppTypography';
import { Card, Heading, Page } from '@/components/MacroUI';
import { tx, useUiLanguage, logicalStyle } from '@/lib/i18n';
import { useColors } from '@/hooks/useColors';

const PRIVACY_URL = 'https://njaarjeedamalm.blogspot.com/2026/10/blog-post.html';
const TERMS_URL = 'https://njaarjeedamalm.blogspot.com/2026/12/blog-post.html';

export default function PrivacyPolicyScreen() {
  useUiLanguage();
  const colors = useColors();

  const openLink = (url: string) => {
    void Linking.openURL(url).catch(() => {});
  };

  return (
    <Page>
      <View style={logicalStyle(styles.topLine)}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tx('رجوع')}
          onPress={() => router.back()}
          style={logicalStyle([styles.backButton, { backgroundColor: colors.secondary }])}
        >
          <Feather name="arrow-right" size={18} color={colors.secondaryForeground} />
        </Pressable>
        <View style={logicalStyle({ flex: 1 })}>
          <Heading title={tx('سياسة الخصوصية')} />
        </View>
      </View>

      <Card style={logicalStyle([styles.summary, { backgroundColor: colors.accent }])}>
        <Feather name="shield" size={19} color={colors.accentForeground} />
        <Text style={logicalStyle([styles.summaryText, { color: colors.foreground }])}>
          {tx('تبدأ معالجة التحليل الذكي عند ضغطك زر التحليل أو الإرسال.')}
        </Text>
      </Card>

      <Card style={logicalStyle(styles.section)}>
        <Text style={logicalStyle([styles.sectionTitle, { color: colors.foreground }])}>
          {tx('ما الذي قد يُرسل؟')}
        </Text>
        <Text style={logicalStyle([styles.bodyText, { color: colors.mutedForeground }])}>
          {tx('الوجبة: النص أو الصورة أو التسجيل الذي اخترت تحليله.')}
        </Text>
        <Text style={logicalStyle([styles.bodyText, { color: colors.mutedForeground }])}>
          {tx('المستشار: سؤالك وسياق المحادثة، أو ملخص سجلات الأسبوع وأهدافك عند طلب مراجعته.')}
        </Text>
        <Text style={logicalStyle([styles.bodyText, { color: colors.mutedForeground }])}>
          {tx('الوصفات والتمارين: نص الوصفة أو رابطها العام، وسؤالك أو الصورة التي اخترت تحليلها.')}
        </Text>
        <Text style={logicalStyle([styles.bodyText, { color: colors.mutedForeground }])}>
          {tx('مقارنة التقدم: الصور والقياسات عند طلب المقارنة. التحليل الأسبوعي يعمل فقط إذا فعّلت خياره.')}
        </Text>
        <Text style={logicalStyle([styles.bodyText, { color: colors.mutedForeground }])}>
          {tx('يُحفظ سجل محادثة المستشار على جهازك ويمكنك مسحه من الشاشة.')}
        </Text>
      </Card>

      <Card style={logicalStyle(styles.section)}>
        <Text style={logicalStyle([styles.sectionTitle, { color: colors.foreground }])}>
          {tx('استخدام التحليل')}
        </Text>
        <Text style={logicalStyle([styles.bodyText, { color: colors.mutedForeground }])}>
          {tx('تُعالج طلبات الذكاء الاصطناعي عبر خدمات Replit وOpenAI. وقد يُرسل اسم الصنف وعلامته إلى Google Gemini مع بحث Google للعثور على معلومات غذائية منشورة. تجنّب إدخال معلومات لا ترغب بمشاركتها.')}
        </Text>
        <Text style={logicalStyle([styles.bodyText, { color: colors.mutedForeground }])}>
          {tx('النتائج إرشادية وليست تشخيصًا أو بديلًا عن المختص.')}
        </Text>
      </Card>

      <Card style={logicalStyle(styles.section)}>
        <Text style={logicalStyle([styles.sectionTitle, { color: colors.foreground }])}>
          {tx('السياسات الكاملة')}
        </Text>
        <Pressable
          accessibilityRole="link"
          onPress={() => openLink(PRIVACY_URL)}
          style={logicalStyle(styles.linkRow)}
          testID="official-privacy-policy"
        >
          <Feather name="external-link" size={16} color={colors.primary} />
          <Text style={logicalStyle([styles.linkText, { color: colors.primary }])}>{tx('سياسة الخصوصية الكاملة')}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="link"
          onPress={() => openLink(TERMS_URL)}
          style={logicalStyle(styles.linkRow)}
          testID="official-terms-of-use"
        >
          <Feather name="external-link" size={16} color={colors.primary} />
          <Text style={logicalStyle([styles.linkText, { color: colors.primary }])}>{tx('شروط الاستخدام')}</Text>
        </Pressable>
      </Card>
    </Page>
  );
}

const styles = StyleSheet.create({
  topLine: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  backButton: { width: 38, height: 38, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  summary: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  summaryText: { flex: 1, textAlign: 'right', fontSize: 13, fontWeight: '700', lineHeight: 20 },
  section: { gap: 10 },
  sectionTitle: { textAlign: 'right', fontSize: 15, fontWeight: '800' },
  bodyText: { textAlign: 'right', fontSize: 12, lineHeight: 19 },
  linkRow: { minHeight: 42, flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  linkText: { fontSize: 13, fontWeight: '700', textAlign: 'right' },
});
