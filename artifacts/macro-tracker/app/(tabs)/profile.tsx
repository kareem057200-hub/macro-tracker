import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { ActionButton, Card, Field, Heading, Page, SectionTitle } from '@/components/MacroUI';
import { useMacro } from '@/context/MacroContext';
import { useColors } from '@/hooks/useColors';

export default function GoalsScreen() {
  const colors = useColors();
  const { goals, updateGoals, ready } = useMacro();
  const [calories, setCalories] = useState(`${goals.calories}`);
  const [protein, setProtein] = useState(`${goals.protein}`);
  const [carbs, setCarbs] = useState(`${goals.carbs}`);
  const [fat, setFat] = useState(`${goals.fat}`);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!ready) return;
    setCalories(`${goals.calories}`);
    setProtein(`${goals.protein}`);
    setCarbs(`${goals.carbs}`);
    setFat(`${goals.fat}`);
  }, [goals, ready]);

  const save = () => {
    const values = [calories, protein, carbs, fat].map(Number);
    if (values.some((value) => !Number.isFinite(value) || value <= 0 || value > 10000)) {
      Alert.alert('تحقق من الأرقام', 'أدخل أرقامًا أكبر من صفر وأقل من 10000.');
      return;
    }
    updateGoals({ calories: values[0], protein: values[1], carbs: values[2], fat: values[3] });
    setSaved(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  return (
    <Page>
      <Heading title="أهدافك اليومية" subtitle="عدّل أهدافك لتناسب خطتك" />
      <Card style={styles.intro}>
        <View style={[styles.introIcon, { backgroundColor: colors.accent }]}>
          <Feather name="target" size={22} color={colors.accentForeground} />
        </View>
        <Text style={[styles.introText, { color: colors.mutedForeground }]}>
          القيم الافتراضية نقطة بداية عامة فقط. اضبط أهدافك حسب احتياجك أو توجيهات مختص.
        </Text>
      </Card>
      <Card style={styles.formCard}>
        <SectionTitle>السعرات والماكروز</SectionTitle>
        <Field label="السعرات (سعرة)" value={calories} onChangeText={setCalories} keyboardType="number-pad" testID="goal-calories" />
        <Field label="البروتين (غ)" value={protein} onChangeText={setProtein} keyboardType="number-pad" testID="goal-protein" />
        <Field label="الكربوهيدرات (غ)" value={carbs} onChangeText={setCarbs} keyboardType="number-pad" testID="goal-carbs" />
        <Field label="الدهون (غ)" value={fat} onChangeText={setFat} keyboardType="number-pad" testID="goal-fat" />
        <ActionButton title="حفظ الأهداف" onPress={save} icon={<Feather name="check" size={17} color={colors.primaryForeground} />} testID="save-goals" />
        {saved ? <Text style={[styles.saved, { color: colors.accentForeground }]}>تم تحديث أهدافك اليومية</Text> : null}
      </Card>
      <Card style={styles.privacyCard}>
        <Feather name="lock" size={17} color={colors.accentForeground} />
        <View style={styles.privacyCopy}>
          <Text style={[styles.privacyTitle, { color: colors.foreground }]}>بياناتك على جهازك</Text>
          <Text style={[styles.privacyText, { color: colors.mutedForeground }]}>سجل الوجبات والأهداف محفوظ محليًا على هذا الجهاز.</Text>
        </View>
      </Card>
    </Page>
  );
}

const styles = StyleSheet.create({
  intro: { flexDirection: 'row-reverse', gap: 13, alignItems: 'center' },
  introIcon: { width: 42, height: 42, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  introText: { flex: 1, textAlign: 'right', writingDirection: 'rtl', fontSize: 12, lineHeight: 19 },
  formCard: { gap: 15 },
  saved: { textAlign: 'center', fontSize: 13, fontWeight: '700' },
  privacyCard: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12 },
  privacyCopy: { flex: 1, alignItems: 'flex-end', gap: 4 },
  privacyTitle: { textAlign: 'right', fontWeight: '700', fontSize: 13 },
  privacyText: { textAlign: 'right', writingDirection: 'rtl', fontSize: 11, lineHeight: 17 },
});
