import { Feather } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card, Heading, Page } from '@/components/MacroUI';
import { useMacro } from '@/context/MacroContext';
import { useColors } from '@/hooks/useColors';

export default function HistoryScreen() {
  const colors = useColors();
  const { entries } = useMacro();
  const dayKeys = [...new Set(entries.map((entry) => entry.date))].sort((a, b) => b.localeCompare(a));

  return (
    <Page>
      <Heading title="سجلّك" subtitle="تابع وجباتك وأيامك السابقة" />
      {dayKeys.length === 0 ? (
        <Card style={styles.empty}>
          <View style={[styles.emptyIcon, { backgroundColor: colors.accent }]}>
            <Feather name="calendar" size={23} color={colors.accentForeground} />
          </View>
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>سجلك يبدأ من هنا</Text>
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>أضف أول وجبة، وستجد ملخص أيامك السابقة في هذه الصفحة.</Text>
        </Card>
      ) : (
        dayKeys.map((date) => {
          const dayEntries = entries.filter((entry) => entry.date === date);
          const sum = dayEntries.reduce((total, entry) => ({
            calories: total.calories + entry.calories,
            protein: total.protein + entry.protein,
            carbs: total.carbs + entry.carbs,
            fat: total.fat + entry.fat,
          }), { calories: 0, protein: 0, carbs: 0, fat: 0 });
          const dateLabel = new Date(`${date}T12:00:00`).toLocaleDateString('ar-SA', { weekday: 'long', day: 'numeric', month: 'long' });
          return (
            <Card key={date} style={styles.dayCard}>
              <View style={styles.dayHeader}>
                <Text style={[styles.dayDate, { color: colors.foreground }]}>{dateLabel}</Text>
                <View style={[styles.dayIcon, { backgroundColor: colors.accent }]}>
                  <Feather name="check" size={16} color={colors.accentForeground} />
                </View>
              </View>
              <View style={[styles.summaryRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.summaryValue, { color: colors.primary }]}>{Math.round(sum.calories)} سعرة</Text>
                <Text style={[styles.summaryLabel, { color: colors.mutedForeground }]}>السعرات</Text>
              </View>
              <View style={styles.macroRow}>
                <Text style={[styles.macroStat, { color: colors.foreground }]}>دهون {Math.round(sum.fat)}غ</Text>
                <Text style={[styles.macroStat, { color: colors.foreground }]}>كربوهيدرات {Math.round(sum.carbs)}غ</Text>
                <Text style={[styles.macroStat, { color: colors.foreground }]}>بروتين {Math.round(sum.protein)}غ</Text>
              </View>
              <Text style={[styles.itemCount, { color: colors.mutedForeground }]}>{dayEntries.length} منتجات مسجلة</Text>
            </Card>
          );
        })
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', gap: 10, paddingVertical: 34, marginTop: 12 },
  emptyIcon: { width: 54, height: 54, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 17, fontWeight: '800', textAlign: 'center' },
  emptyText: { textAlign: 'center', writingDirection: 'rtl', fontSize: 13, lineHeight: 21, maxWidth: 260 },
  dayCard: { gap: 14 },
  dayHeader: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' },
  dayDate: { fontSize: 16, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  dayIcon: { width: 32, height: 32, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  summaryRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 12, borderBottomWidth: 1 },
  summaryValue: { fontSize: 17, fontWeight: '800' },
  summaryLabel: { fontSize: 12 },
  macroRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', gap: 4 },
  macroStat: { fontSize: 11, fontWeight: '600', textAlign: 'right', writingDirection: 'rtl' },
  itemCount: { textAlign: 'right', fontSize: 11 },
});
