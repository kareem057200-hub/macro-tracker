import { Feather } from '@/components/SafeFeather';
import { Card } from '@/components/MacroUI';
import type { DiaryEntry } from '@/context/MacroContext';
import { useColors } from '@/hooks/useColors';
import { summarizeMacroDistribution } from '@/lib/macro-distribution';
import { logicalStyle, tx, uiLocale, useUiLanguage } from '@/lib/i18n';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';

type Segment = {
  key: 'protein' | 'carbs' | 'fat';
  label: string;
  grams: number;
  percent: number;
  tint: string;
};

const CHART_SIZE = 200;
const CENTER = CHART_SIZE / 2;
const OUTER_RADIUS = 86;
const INNER_RADIUS = 52;

function pointOnCircle(radius: number, degrees: number) {
  const radians = (degrees * Math.PI) / 180;
  return {
    x: CENTER + radius * Math.cos(radians),
    y: CENTER + radius * Math.sin(radians),
  };
}

function segmentPath(startAngle: number, endAngle: number) {
  const gap = Math.min(2, (endAngle - startAngle) / 3);
  const start = startAngle + gap / 2;
  const end = endAngle - gap / 2;
  const outerStart = pointOnCircle(OUTER_RADIUS, start);
  const outerEnd = pointOnCircle(OUTER_RADIUS, end);
  const innerEnd = pointOnCircle(INNER_RADIUS, end);
  const innerStart = pointOnCircle(INNER_RADIUS, start);
  const largeArc = end - start > 180 ? 1 : 0;
  return [
    `M ${outerStart.x} ${outerStart.y}`,
    `A ${OUTER_RADIUS} ${OUTER_RADIUS} 0 ${largeArc} 1 ${outerEnd.x} ${outerEnd.y}`,
    `L ${innerEnd.x} ${innerEnd.y}`,
    `A ${INNER_RADIUS} ${INNER_RADIUS} 0 ${largeArc} 0 ${innerStart.x} ${innerStart.y}`,
    'Z',
  ].join(' ');
}

function DistributionDonut({ segments, noDataColor, labelColor }: {
  segments: Segment[];
  noDataColor: string;
  labelColor: string;
}) {
  const active = segments.filter((segment) => segment.grams > 0 && segment.percent > 0);
  if (!active.length) {
    return (
      <Svg width={CHART_SIZE} height={CHART_SIZE} viewBox={`0 0 ${CHART_SIZE} ${CHART_SIZE}`}>
        <Circle
          cx={CENTER}
          cy={CENTER}
          r={(OUTER_RADIUS + INNER_RADIUS) / 2}
          fill="none"
          stroke={noDataColor}
          strokeWidth={OUTER_RADIUS - INNER_RADIUS}
        />
      </Svg>
    );
  }

  if (active.length === 1) {
    return (
      <Svg width={CHART_SIZE} height={CHART_SIZE} viewBox={`0 0 ${CHART_SIZE} ${CHART_SIZE}`}>
        <Circle
          cx={CENTER}
          cy={CENTER}
          r={(OUTER_RADIUS + INNER_RADIUS) / 2}
          fill="none"
          stroke={active[0].tint}
          strokeWidth={OUTER_RADIUS - INNER_RADIUS}
        />
        <SvgText
          x={CENTER}
          y={CENTER - (OUTER_RADIUS + INNER_RADIUS) / 2 + 5}
          textAnchor="middle"
          fill={labelColor}
          fontSize={13}
          fontWeight="700"
        >
          {`${Math.round(active[0].percent)}%`}
        </SvgText>
      </Svg>
    );
  }

  let angle = -90;
  const arcs = active.map((segment) => {
    const sweep = segment.percent * 3.6;
    const start = angle;
    const end = angle + sweep;
    angle = end;
    const mid = (start + end) / 2;
    const labelPoint = pointOnCircle((OUTER_RADIUS + INNER_RADIUS) / 2, mid);
    return { segment, path: segmentPath(start, end), labelPoint };
  });

  return (
    <Svg width={CHART_SIZE} height={CHART_SIZE} viewBox={`0 0 ${CHART_SIZE} ${CHART_SIZE}`}>
      {arcs.map(({ segment, path, labelPoint }) => (
        <Path key={segment.key} d={path} fill={segment.tint} />
      ))}
      {arcs.filter(({ segment }) => segment.percent >= 8).map(({ segment, labelPoint }) => (
        <SvgText
          key={`${segment.key}-label`}
          x={labelPoint.x}
          y={labelPoint.y + 4}
          textAnchor="middle"
          fill={labelColor}
          fontSize={13}
          fontWeight="700"
        >
          {`${Math.round(segment.percent)}%`}
        </SvgText>
      ))}
    </Svg>
  );
}

export function MacroDistributionCard({ entries, today }: { entries: DiaryEntry[]; today: string }) {
  useUiLanguage();
  const colors = useColors();
  const summary = summarizeMacroDistribution(entries, today);
  const segments: Segment[] = [
    { key: 'protein', label: tx('بروتين'), grams: summary.totals.protein, percent: summary.shares.protein, tint: colors.protein },
    { key: 'carbs', label: tx('كربوهيدرات'), grams: summary.totals.carbs, percent: summary.shares.carbs, tint: colors.carbs },
    { key: 'fat', label: tx('دهون'), grams: summary.totals.fat, percent: summary.shares.fat, tint: colors.fat },
  ];
  const averages = [
    { key: 'protein', label: tx('بروتين'), value: summary.dailyAverages.protein, unit: tx('غ'), tint: colors.protein },
    { key: 'carbs', label: tx('كربوهيدرات'), value: summary.dailyAverages.carbs, unit: tx('غ'), tint: colors.carbs },
    { key: 'fat', label: tx('دهون'), value: summary.dailyAverages.fat, unit: tx('غ'), tint: colors.fat },
    { key: 'calories', label: tx('السعرات'), value: summary.dailyAverages.calories, unit: tx('سعرة'), tint: colors.primary },
  ];

  return (
    <Card style={logicalStyle(styles.card)}>
      <View style={logicalStyle(styles.header)}>
        <View style={logicalStyle([styles.headerIcon, { backgroundColor: colors.accent }])}>
          <Feather name="pie-chart" size={17} color={colors.accentForeground} />
        </View>
        <View style={logicalStyle(styles.headingText)}>
          <Text style={logicalStyle([styles.title, { color: colors.foreground }])}>{tx('توزيع العناصر الغذائية')}</Text>
          <Text style={logicalStyle([styles.subtitle, { color: colors.mutedForeground }])}>{tx('آخر 7 أيام')}</Text>
        </View>
      </View>

      <View style={logicalStyle(styles.chartRow)}>
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={tx('مخطط توزيع الماكروز خلال آخر 7 أيام')}
        >
          <DistributionDonut
            segments={segments}
            noDataColor={colors.muted}
            labelColor={colors.cardForeground}
          />
        </View>
        <View style={logicalStyle(styles.legend)}>
          {segments.map((segment) => (
            <View key={segment.key} style={logicalStyle(styles.legendRow)}>
              <View style={logicalStyle([styles.legendDot, { backgroundColor: segment.tint }])} />
              <View style={logicalStyle(styles.legendCopy)}>
                <Text style={logicalStyle([styles.legendName, { color: colors.foreground }])}>{segment.label}</Text>
                <Text style={logicalStyle([styles.legendGrams, { color: colors.mutedForeground }])}>
                  {Math.round(segment.grams).toLocaleString(uiLocale())} {tx('غ')}
                </Text>
              </View>
              <Text style={logicalStyle([styles.legendPercent, { color: segment.tint }])}>
                {Math.round(segment.percent)}%
              </Text>
            </View>
          ))}
        </View>
      </View>

      {summary.macroEnergyKcal === 0 ? (
        <Text style={logicalStyle([styles.emptyHint, { color: colors.mutedForeground }])}>
          {tx('لا توجد بيانات ماكروز كافية خلال آخر 7 أيام.')}
        </Text>
      ) : null}

      <View style={logicalStyle([styles.averagePanel, { backgroundColor: colors.secondary }])}>
        <View style={logicalStyle(styles.averageHeader)}>
          <Text style={logicalStyle([styles.averageTitle, { color: colors.foreground }])}>{tx('المتوسط اليومي')}</Text>
          <Text style={logicalStyle([styles.averageCaption, { color: colors.mutedForeground }])}>
            {tx('أيام التسجيل: {0} من 7', summary.loggedDays)}
          </Text>
        </View>
        <View style={logicalStyle(styles.averageGrid)}>
          {averages.map((item) => (
            <View key={item.key} style={logicalStyle(styles.averageItem)}>
              <Text numberOfLines={1} style={logicalStyle([styles.averageLabel, { color: item.tint }])}>{item.label}</Text>
              <Text numberOfLines={1} style={logicalStyle([styles.averageValue, { color: colors.foreground }])}>
                {Math.round(item.value).toLocaleString(uiLocale())}
              </Text>
              <Text style={logicalStyle([styles.averageUnit, { color: colors.mutedForeground }])}>{item.unit}</Text>
            </View>
          ))}
        </View>
      </View>

      <Text style={logicalStyle([styles.note, { color: colors.mutedForeground }])}>
        {tx('النسب محسوبة من السعرات التقديرية للماكروز: 4 سعرات لكل غرام بروتين أو كارب، و9 للدهون. المتوسط للأيام المسجلة فقط.')}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 14, padding: 16 },
  header: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  headerIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  headingText: { flex: 1, alignItems: 'flex-end', gap: 3 },
  title: { fontSize: 15, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  subtitle: { fontSize: 11, textAlign: 'right', writingDirection: 'rtl' },
  chartRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  legend: { flex: 1, gap: 13, minWidth: 112 },
  legendRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6 },
  legendDot: { width: 9, height: 9, borderRadius: 5 },
  legendCopy: { flex: 1, alignItems: 'flex-end', gap: 2 },
  legendName: { fontSize: 12, fontWeight: '700', textAlign: 'right', writingDirection: 'rtl' },
  legendGrams: { fontSize: 11, textAlign: 'right', writingDirection: 'rtl' },
  legendPercent: { minWidth: 33, fontSize: 12, fontWeight: '800', textAlign: 'left' },
  emptyHint: { fontSize: 12, lineHeight: 18, textAlign: 'center', writingDirection: 'rtl' },
  averagePanel: { gap: 11, borderRadius: 14, padding: 12 },
  averageHeader: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  averageTitle: { fontSize: 13, fontWeight: '800', textAlign: 'right' },
  averageCaption: { fontSize: 10, textAlign: 'left', writingDirection: 'rtl' },
  averageGrid: { flexDirection: 'row-reverse', gap: 3 },
  averageItem: { flex: 1, minWidth: 0, alignItems: 'center', gap: 2 },
  averageLabel: { fontSize: 10, fontWeight: '700', textAlign: 'center' },
  averageValue: { fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'], textAlign: 'center' },
  averageUnit: { fontSize: 9, textAlign: 'center' },
  note: { fontSize: 10, lineHeight: 15, textAlign: 'right', writingDirection: 'rtl' },
});
