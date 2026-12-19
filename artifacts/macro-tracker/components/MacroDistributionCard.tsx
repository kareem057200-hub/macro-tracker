import { Feather } from '@/components/SafeFeather';
import { Card, Field } from '@/components/MacroUI';
import type { DiaryEntry } from '@/context/MacroContext';
import { useColors } from '@/hooks/useColors';
import {
  getMacroDistributionRangeError,
  summarizeMacroDistribution,
} from '@/lib/macro-distribution';
import { logicalStyle, tx, uiLocale, useUiLanguage } from '@/lib/i18n';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';

type Segment = {
  key: 'protein' | 'carbs' | 'fat';
  label: string;
  grams: number;
  percent: number;
  tint: string;
};

function pointOnCircle(radius: number, degrees: number, center: number) {
  const radians = (degrees * Math.PI) / 180;
  return {
    x: center + radius * Math.cos(radians),
    y: center + radius * Math.sin(radians),
  };
}

function segmentPath(startAngle: number, endAngle: number, size: number) {
  const center = size / 2;
  const outerRadius = size * 0.43;
  const innerRadius = size * 0.26;
  const gap = Math.min(2, (endAngle - startAngle) / 3);
  const start = startAngle + gap / 2;
  const end = endAngle - gap / 2;
  const outerStart = pointOnCircle(outerRadius, start, center);
  const outerEnd = pointOnCircle(outerRadius, end, center);
  const innerEnd = pointOnCircle(innerRadius, end, center);
  const innerStart = pointOnCircle(innerRadius, start, center);
  const largeArc = end - start > 180 ? 1 : 0;
  return [
    `M ${outerStart.x} ${outerStart.y}`,
    `A ${outerRadius} ${outerRadius} 0 ${largeArc} 1 ${outerEnd.x} ${outerEnd.y}`,
    `L ${innerEnd.x} ${innerEnd.y}`,
    `A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${innerStart.x} ${innerStart.y}`,
    'Z',
  ].join(' ');
}

function shiftDateKey(dateKey: string, days: number) {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(year, month - 1, day, 12);
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function DistributionDonut({ segments, noDataColor, labelColor, size }: {
  segments: Segment[];
  noDataColor: string;
  labelColor: string;
  size: number;
}) {
  const center = size / 2;
  const outerRadius = size * 0.43;
  const innerRadius = size * 0.26;
  const ringWidth = outerRadius - innerRadius;
  const active = segments.filter((segment) => segment.grams > 0 && segment.percent > 0);
  if (!active.length) {
    return (
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Circle
          cx={center}
          cy={center}
          r={(outerRadius + innerRadius) / 2}
          fill="none"
          stroke={noDataColor}
          strokeWidth={ringWidth}
        />
      </Svg>
    );
  }

  if (active.length === 1) {
    return (
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Circle
          cx={center}
          cy={center}
          r={(outerRadius + innerRadius) / 2}
          fill="none"
          stroke={active[0].tint}
          strokeWidth={ringWidth}
        />
        <SvgText
          x={center}
          y={center - (outerRadius + innerRadius) / 2 + 5}
          textAnchor="middle"
          fill={labelColor}
          fontSize={Math.max(10, size * 0.065)}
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
    const labelPoint = pointOnCircle((outerRadius + innerRadius) / 2, mid, center);
    return { segment, path: segmentPath(start, end, size), labelPoint };
  });

  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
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
          fontSize={Math.max(10, size * 0.065)}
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
  const { width } = useWindowDimensions();
  const chartSize = Math.max(142, Math.min(200, width - 258));
  const [selectedDays, setSelectedDays] = useState(7);
  const [customRange, setCustomRange] = useState(false);
  const [customStart, setCustomStart] = useState(() => shiftDateKey(today, -6));
  const [customEnd, setCustomEnd] = useState(today);
  const rangeError = customRange ? getMacroDistributionRangeError(customStart, customEnd, today) : null;
  const summary = summarizeMacroDistribution(
    entries,
    today,
    customRange ? { start: customStart, end: customEnd } : selectedDays,
  );
  const periodLabel = customRange
    ? rangeError ? tx('حدد تاريخي بداية ونهاية صحيحين.') : tx('من {0} إلى {1}', customStart, customEnd)
    : tx('آخر {0} يوم', selectedDays);
  const rangeOptions = [7, 10, 14, 30];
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
          <Text style={logicalStyle([styles.subtitle, { color: colors.mutedForeground }])}>{periodLabel}</Text>
        </View>
      </View>

      <View style={logicalStyle(styles.periodOptions)}>
        {rangeOptions.map((days) => {
          const selected = !customRange && selectedDays === days;
          return (
            <Pressable
              key={days}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => { setSelectedDays(days); setCustomRange(false); }}
              style={logicalStyle([
                styles.periodChip,
                { backgroundColor: selected ? colors.primary : colors.secondary, borderColor: selected ? colors.primary : colors.border },
              ])}
              testID={`macro-period-${days}`}
            >
              <Text style={logicalStyle([styles.periodText, { color: selected ? colors.primaryForeground : colors.foreground }])}>
                {tx('آخر {0} يوم', days)}
              </Text>
            </Pressable>
          );
        })}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: customRange }}
          onPress={() => setCustomRange(true)}
          style={logicalStyle([
            styles.periodChip,
            { backgroundColor: customRange ? colors.primary : colors.secondary, borderColor: customRange ? colors.primary : colors.border },
          ])}
          testID="macro-period-custom"
        >
          <Text style={logicalStyle([styles.periodText, { color: customRange ? colors.primaryForeground : colors.foreground }])}>
            {tx('تاريخ محدد')}
          </Text>
        </Pressable>
      </View>
      {customRange ? (
        <View style={logicalStyle(styles.dateRangeFields)}>
          <Field
            label={tx('إلى تاريخ')}
            value={customEnd}
            onChangeText={setCustomEnd}
            placeholder="YYYY-MM-DD"
            keyboardType="numbers-and-punctuation"
            maxLength={10}
            testID="macro-range-end"
          />
          <Field
            label={tx('من تاريخ')}
            value={customStart}
            onChangeText={setCustomStart}
            placeholder="YYYY-MM-DD"
            keyboardType="numbers-and-punctuation"
            maxLength={10}
            testID="macro-range-start"
          />
          {rangeError ? (
            <Text accessibilityRole="alert" style={logicalStyle([styles.rangeError, { color: colors.destructive }])}>
              {rangeError === 'order' ? tx('تاريخ البداية يجب أن يسبق تاريخ النهاية.')
                : rangeError === 'future' ? tx('لا يمكن أن يكون تاريخ النهاية في المستقبل.')
                  : rangeError === 'long' ? tx('الفترة المحددة لا تتجاوز 366 يومًا.')
                    : tx('اكتب التاريخ بصيغة سنة-شهر-يوم.')}</Text>
          ) : null}
        </View>
      ) : null}

      <View style={logicalStyle(styles.chartRow)}>
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={tx('مخطط توزيع الماكروز للفترة {0}', periodLabel)}
        >
          <DistributionDonut
            segments={segments}
            noDataColor={colors.muted}
            labelColor={colors.cardForeground}
            size={chartSize}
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
          {tx('لا توجد بيانات ماكروز كافية في هذه الفترة.')}</Text>
      ) : null}

      <View style={logicalStyle([styles.averagePanel, { backgroundColor: colors.secondary }])}>
        <View style={logicalStyle(styles.averageHeader)}>
          <Text style={logicalStyle([styles.averageTitle, { color: colors.foreground }])}>{tx('المتوسط اليومي')}</Text>
          <Text style={logicalStyle([styles.averageCaption, { color: colors.mutedForeground }])}>
            {tx('أيام التسجيل: {0} من {1}', summary.loggedDays, summary.days.length)}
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
  periodOptions: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6 },
  periodChip: { borderWidth: 1, borderRadius: 999, minHeight: 34, justifyContent: 'center', paddingHorizontal: 10 },
  periodText: { fontSize: 10, fontWeight: '700' },
  dateRangeFields: { gap: 8 },
  rangeError: { fontSize: 11, textAlign: 'right', writingDirection: 'rtl' },
  chartRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 2, width: '100%' },
  legend: { flex: 1, flexShrink: 1, gap: 13, minWidth: 100 },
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
