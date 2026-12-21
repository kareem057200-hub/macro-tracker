import { Feather } from '@/components/SafeFeather';
import { Card, Page } from '@/components/MacroUI';
import { useColors } from '@/hooks/useColors';
import { useI18n, type AppLanguage, logicalStyle } from '@/lib/i18n';
import { NUTRITION_TIPS, type NutritionTip, type NutritionTipCategory } from '@/lib/nutrition-tips';
import React, { useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { router } from 'expo-router';

type Filter = 'all' | NutritionTipCategory;

function labelFor(language: AppLanguage, arabic: string, english: string) {
  return language === 'ar' ? arabic : english;
}

function TipCard({
  tip,
  expanded,
  language,
  onToggle,
}: {
  tip: NutritionTip;
  expanded: boolean;
  language: AppLanguage;
  onToggle: () => void;
}) {
  const colors = useColors();
  const { row, start, textAlign, writingDirection } = useI18n();
  const openSource = () => {
    void Linking.openURL(tip.sourceUrl).catch(() => {
      Alert.alert(
        labelFor(language, 'تعذر فتح المصدر', 'Could not open source'),
        labelFor(language, 'تحقق من اتصال الإنترنت ثم حاول مرة أخرى.', 'Check your internet connection and try again.'),
      );
    });
  };

  return (
    <Card style={logicalStyle(styles.tipCard)}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${tip.title[language]} · ${labelFor(language, 'اضغط لعرض التفاصيل', 'Tap to read details')}`}
        onPress={onToggle}
        testID={`nutrition-tip-${tip.id}`}
        style={logicalStyle(styles.tipHeader)}
      >
        <View style={logicalStyle([styles.chevron, { backgroundColor: colors.muted }])}>
          <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={17} color={colors.foreground} />
        </View>
        <View style={logicalStyle([styles.tipHeading, { alignItems: start }])}>
          <Text style={logicalStyle([styles.tipTitle, { color: colors.foreground, textAlign, writingDirection }])}>{tip.title[language]}</Text>
          <Text style={logicalStyle([styles.question, { color: colors.mutedForeground, textAlign, writingDirection }])}>{tip.question[language]}</Text>
        </View>
        <View style={logicalStyle([styles.categoryBadge, { backgroundColor: tip.category === 'myth' ? colors.secondary : colors.accent }])}>
          <Text style={logicalStyle([styles.categoryText, { color: tip.category === 'myth' ? colors.secondaryForeground : colors.accentForeground }])}>
            {tip.category === 'myth'
              ? labelFor(language, 'تصحيح مفهوم', 'Myth check')
              : labelFor(language, 'خطوة عملية', 'Practical tip')}
          </Text>
        </View>
      </Pressable>

      {expanded ? (
        <View style={logicalStyle([styles.details, { borderTopColor: colors.border }])}>
          <View style={logicalStyle(styles.detailBlock)}>
            <Text style={logicalStyle([styles.detailLabel, { color: colors.primary, textAlign, writingDirection }])}>
              {labelFor(language, 'الحقيقة', 'The facts')}
            </Text>
            <Text style={logicalStyle([styles.detailText, { color: colors.foreground, textAlign, writingDirection }])}>{tip.truth[language]}</Text>
          </View>
          <View style={logicalStyle([styles.actionBlock, { backgroundColor: colors.secondary }])}>
            <Text style={logicalStyle([styles.detailLabel, { color: colors.secondaryForeground, textAlign, writingDirection }])}>
              {labelFor(language, 'جرّب هذا', 'Try this')}
            </Text>
            <Text style={logicalStyle([styles.detailText, { color: colors.foreground, textAlign, writingDirection }])}>{tip.action[language]}</Text>
          </View>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`${labelFor(language, 'افتح المصدر', 'Open source')}: ${tip.source}`}
            onPress={openSource}
            testID={`nutrition-source-${tip.id}`}
            style={logicalStyle([styles.sourceButton, { flexDirection: row, alignSelf: start }])}
          >
            <Feather name="external-link" size={14} color={colors.primary} />
            <Text style={logicalStyle([styles.sourceText, { color: colors.primary }])}>
              {labelFor(language, 'المصدر:', 'Source:')} {tip.source}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </Card>
  );
}

export default function NutritionTipsScreen() {
  const colors = useColors();
  const { language, row, start, textAlign, writingDirection } = useI18n();
  const [filter, setFilter] = useState<Filter>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const visibleTips = useMemo(
    () => filter === 'all' ? NUTRITION_TIPS : NUTRITION_TIPS.filter((tip) => tip.category === filter),
    [filter],
  );
  const filters: { id: Filter; ar: string; en: string }[] = [
    { id: 'all', ar: 'الكل', en: 'All' },
    { id: 'myth', ar: 'تصحيح مفاهيم', en: 'Myth checks' },
    { id: 'practice', ar: 'خطوات عملية', en: 'Practical tips' },
  ];

  return (
    <Page>
      <View style={logicalStyle([styles.pageHeader, { flexDirection: row }])}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={labelFor(language, 'رجوع', 'Go back')}
          onPress={() => router.back()}
          testID="nutrition-tips-back"
          style={logicalStyle([styles.backButton, { backgroundColor: colors.card, borderColor: colors.border }])}
        >
          <Feather name={language === 'ar' ? 'arrow-right' : 'arrow-left'} size={19} color={colors.foreground} />
        </Pressable>
        <View style={logicalStyle([styles.headerCopy, { alignItems: start }])}>
          <Text style={logicalStyle([styles.pageTitle, { color: colors.foreground, textAlign, writingDirection }])}>
            {labelFor(language, 'وعي غذائي', 'Nutrition basics')}
          </Text>
          <Text style={logicalStyle([styles.pageSubtitle, { color: colors.mutedForeground, textAlign, writingDirection }])}>
            {labelFor(language, 'معلومات موثوقة وخطوات بسيطة تساعدك تختار بوعي.', 'Evidence-informed notes and small steps to help you make informed choices.')}
          </Text>
        </View>
      </View>

      <View style={logicalStyle([styles.intro, { backgroundColor: colors.accent }])}>
        <Feather name="info" size={17} color={colors.accentForeground} />
        <Text style={logicalStyle([styles.introText, { color: colors.foreground, textAlign, writingDirection }])}>
          {labelFor(language, 'اضغط على أي بطاقة لقراءة الحقيقة، خطوة عملية، ومصدر للمعلومة.', 'Open a card to read the facts, a practical step, and its source.')}
        </Text>
      </View>

      <View style={logicalStyle([styles.filters, { flexDirection: row }])}>
        {filters.map((item) => {
          const selected = filter === item.id;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => {
                setFilter(item.id);
                setExpandedId(null);
              }}
              testID={`nutrition-filter-${item.id}`}
              style={logicalStyle([
                styles.filterChip,
                { backgroundColor: selected ? colors.primary : colors.card, borderColor: selected ? colors.primary : colors.border },
              ])}
            >
              <Text style={logicalStyle([styles.filterText, { color: selected ? colors.primaryForeground : colors.foreground }])}>
                {labelFor(language, item.ar, item.en)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={logicalStyle([styles.resultCount, { color: colors.mutedForeground, textAlign, writingDirection }])}>
        {labelFor(language, `${visibleTips.length} نصائح للقراءة`, `${visibleTips.length} tips`)}
      </Text>

      {visibleTips.map((tip) => (
        <TipCard
          key={tip.id}
          tip={tip}
          language={language}
          expanded={expandedId === tip.id}
          onToggle={() => setExpandedId((current) => current === tip.id ? null : tip.id)}
        />
      ))}

      <View style={logicalStyle([styles.disclaimer, { borderTopColor: colors.border }])}>
        <Feather name="heart" size={15} color={colors.mutedForeground} />
        <Text style={logicalStyle([styles.disclaimerText, { color: colors.mutedForeground, textAlign, writingDirection }])}>
          {labelFor(language, 'هذه معلومات تثقيفية عامة وليست تشخيصًا أو خطة علاجية. إذا كانت لديك حالة صحية أو احتياجات خاصة، استشر مختصًا.', 'This is general education, not a diagnosis or treatment plan. If you have a health condition or special needs, consult a qualified professional.')}
        </Text>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  pageHeader: { alignItems: 'center', gap: 11, marginBottom: 16 },
  backButton: { width: 40, height: 40, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  headerCopy: { flex: 1, alignItems: 'flex-end', gap: 5 },
  pageTitle: { width: '100%', fontSize: 23, fontWeight: '900' },
  pageSubtitle: { width: '100%', fontSize: 12, lineHeight: 19 },
  intro: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 9, padding: 13, borderRadius: 16, marginBottom: 14 },
  introText: { flex: 1, fontSize: 12, lineHeight: 19 },
  filters: { flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  filterChip: { minHeight: 36, paddingHorizontal: 13, borderWidth: 1, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  filterText: { fontSize: 11, fontWeight: '800' },
  resultCount: { width: '100%', fontSize: 11, marginBottom: 3 },
  tipCard: { padding: 14, gap: 12 },
  tipHeader: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 8 },
  chevron: { width: 29, height: 29, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  tipHeading: { flex: 1, alignItems: 'flex-end', gap: 5 },
  tipTitle: { width: '100%', fontSize: 14, fontWeight: '800' },
  question: { width: '100%', fontSize: 11, lineHeight: 17 },
  categoryBadge: { maxWidth: 91, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 20 },
  categoryText: { fontSize: 9, fontWeight: '800', textAlign: 'center' },
  details: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12, gap: 12 },
  detailBlock: { gap: 5 },
  detailLabel: { fontSize: 12, fontWeight: '900' },
  detailText: { fontSize: 12, lineHeight: 21 },
  actionBlock: { padding: 11, borderRadius: 13, gap: 5 },
  sourceButton: { alignSelf: 'flex-start', alignItems: 'center', gap: 6, paddingVertical: 5 },
  sourceText: { fontSize: 10, fontWeight: '800' },
  disclaimer: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 8, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 14, marginTop: 4, marginBottom: 12 },
  disclaimerText: { flex: 1, fontSize: 10, lineHeight: 17 },
});
