'use no memo';
import { tx, useUiLanguage, uiLocale , logicalStyle} from '@/lib/i18n';
import { Feather } from '@/components/SafeFeather';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { BmiInterpretation } from '@/components/BmiInterpretation';
import { ActionButton, Card, Field, Heading, Page, SectionTitle, SmallTag } from '@/components/MacroUI';
import { useMacro, type Goals } from '@/context/MacroContext';
import {
  bmiCategory,
  calculateBmi,
  calculateMacroCalories,
  calculateNutritionEstimate,
  type PersonalProfile,
} from '@/lib/nutrition-calculations';
import { parseDecimalInput } from '@/lib/number-input';
import { useColors } from '@/hooks/useColors';
import { startupMark } from '@/lib/startup-metrics';

type ChoiceProps<T extends string> = {
  label: string;
  value: T;
  selected: T | null;
  onSelect: (value: T) => void;
};

const ACTIVITY_OPTIONS: Array<{ value: PersonalProfile['activityLevel']; label: string; detail: string }> = [
  { value: 'sedentary', get label() { return tx('قليل'); }, get detail() { return tx('جلوس معظم اليوم'); } },
  { value: 'light', get label() { return tx('خفيف'); }, get detail() { return tx('حركة أو تمرين خفيف'); } },
  { value: 'moderate', get label() { return tx('متوسط'); }, get detail() { return tx('تمرين 3–5 أيام'); } },
  { value: 'high', get label() { return tx('مرتفع'); }, get detail() { return tx('تمرين قوي أغلب الأيام'); } },
];

function ChoiceChip<T extends string>({ label, value, selected, onSelect }: ChoiceProps<T>) {
  useUiLanguage();
  const colors = useColors();
  const active = selected === value;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={() => onSelect(value)}
      style={logicalStyle([
        styles.choiceChip,
        {
          backgroundColor: active ? colors.accent : colors.card,
          borderColor: active ? colors.accentForeground : colors.border,
        },
      ])}
    >
      <Text style={logicalStyle([styles.choiceText, { color: active ? colors.accentForeground : colors.foreground }])}>
        {label}
      </Text>
    </Pressable>
  );
}

export default function ProfileSetupScreen() {
  useUiLanguage();
  const colors = useColors();
  const params = useLocalSearchParams<{ returnTo?: string }>();
  const { ready, personalProfile, goals, savePersonalProfile } = useMacro();
  useEffect(() => { if (ready) startupMark('interactive'); }, [ready]);
  const [age, setAge] = useState(personalProfile ? String(personalProfile.age) : '');
  const [heightCm, setHeightCm] = useState(personalProfile ? String(personalProfile.heightCm) : '');
  const [currentWeightKg, setCurrentWeightKg] = useState(
    personalProfile ? String(personalProfile.currentWeightKg) : '',
  );
  const [targetWeightKg, setTargetWeightKg] = useState(
    personalProfile?.targetWeightKg ? String(personalProfile.targetWeightKg) : '',
  );
  const [sexForFormula, setSexForFormula] = useState<PersonalProfile['sexForFormula'] | null>(
    personalProfile?.sexForFormula ?? null,
  );
  const [activityLevel, setActivityLevel] = useState<PersonalProfile['activityLevel'] | null>(
    personalProfile?.activityLevel ?? null,
  );
  const [goal, setGoal] = useState<PersonalProfile['goal'] | null>(personalProfile?.goal ?? null);
  const [calories, setCalories] = useState(String(calculateMacroCalories(goals)));
  const [protein, setProtein] = useState(String(goals.protein));
  const [carbs, setCarbs] = useState(String(goals.carbs));
  const [fat, setFat] = useState(String(goals.fat));
  const [targetsEdited, setTargetsEdited] = useState(
    Boolean(personalProfile) ||
    goals.calories !== 2000 ||
    goals.protein !== 130 ||
    goals.carbs !== 220 ||
    goals.fat !== 65,
  );

  const numericAge = Number(age);
  const numericHeight = Number(heightCm);
  const numericWeight = Number(currentWeightKg);
  const numericTargetWeight = targetWeightKg.trim() ? Number(targetWeightKg) : undefined;

  const bmi = useMemo(() => {
    if (
      !Number.isFinite(numericHeight) ||
      !Number.isFinite(numericWeight) ||
      numericHeight < 100 ||
      numericHeight > 240 ||
      numericWeight < 25 ||
      numericWeight > 350
    ) return null;
    return calculateBmi(numericWeight, numericHeight);
  }, [numericHeight, numericWeight]);

  const draftProfile = useMemo<PersonalProfile | null>(() => {
    if (
      !Number.isInteger(numericAge) ||
      numericAge < 13 ||
      numericAge > 100 ||
      !Number.isFinite(numericHeight) ||
      numericHeight < 100 ||
      numericHeight > 240 ||
      !Number.isFinite(numericWeight) ||
      numericWeight < 25 ||
      numericWeight > 350 ||
      !sexForFormula ||
      !activityLevel ||
      !goal
    ) return null;
    return {
      age: numericAge,
      heightCm: numericHeight,
      currentWeightKg: numericWeight,
      ...(numericTargetWeight === undefined ? {} : { targetWeightKg: numericTargetWeight }),
      sexForFormula,
      activityLevel,
      goal,
    };
  }, [numericAge, numericHeight, numericWeight, numericTargetWeight, sexForFormula, activityLevel, goal]);

  const estimate = useMemo(
    () => draftProfile ? calculateNutritionEstimate(draftProfile) : null,
    [draftProfile],
  );

  useEffect(() => {
    if (!estimate || targetsEdited) return;
    setCalories(String(estimate.goals.calories));
    setProtein(String(estimate.goals.protein));
    setCarbs(String(estimate.goals.carbs));
    setFat(String(estimate.goals.fat));
  }, [estimate, targetsEdited]);

  const useEstimatedTargets = () => {
    if (!estimate) return;
    setCalories(String(estimate.goals.calories));
    setProtein(String(estimate.goals.protein));
    setCarbs(String(estimate.goals.carbs));
    setFat(String(estimate.goals.fat));
    setTargetsEdited(false);
  };

  const updateMacroTarget = (key: 'protein' | 'carbs' | 'fat', value: string) => {
    const next = { protein, carbs, fat, [key]: value };
    if (key === 'protein') setProtein(value);
    if (key === 'carbs') setCarbs(value);
    if (key === 'fat') setFat(value);
    const values = [next.protein, next.carbs, next.fat].map(parseDecimalInput);
    if (values.some((item) => item === null || item < 0)) {
      setCalories('');
    } else {
      setCalories(String(calculateMacroCalories({
        protein: values[0]!,
        carbs: values[1]!,
        fat: values[2]!,
      })));
    }
    setTargetsEdited(true);
  };

  const save = () => {
    if (!ready) return;
    if (!sexForFormula || !activityLevel || !goal) {
      Alert.alert(tx('أكمل اختياراتك'), tx('اختر نشاطك وهدفك، وحدد طريقة حساب الجنس أو اختر «يدوي».'));
      return;
    }
    if (!draftProfile) {
      Alert.alert(tx('أكمل بياناتك'), tx('أدخل العمر والطول والوزن الحالي ضمن النطاقات الموضحة.'));
      return;
    }
    if (
      numericTargetWeight !== undefined &&
      (!Number.isFinite(numericTargetWeight) || numericTargetWeight < 25 || numericTargetWeight > 350)
    ) {
      Alert.alert(tx('تحقق من الوزن المستهدف'), tx('أدخل وزنًا مستهدفًا بين 25 و350 كغ أو اتركه فارغًا.'));
      return;
    }
    const values = [protein, carbs, fat].map(parseDecimalInput);
    if (values.some((value) => value === null || !Number.isFinite(value) || value <= 0 || value > 10000)) {
      Alert.alert(tx('تحقق من أهدافك'), tx('أدخل أرقامًا أكبر من صفر وأقل من 10000، أو استخدم التقديرات المقترحة.'));
      return;
    }
    const roundedProtein = Math.round(values[0]!);
    const roundedCarbs = Math.round(values[1]!);
    const roundedFat = Math.round(values[2]!);
    const nextGoals: Goals = {
      calories: calculateMacroCalories({ protein: roundedProtein, carbs: roundedCarbs, fat: roundedFat }),
      protein: roundedProtein,
      carbs: roundedCarbs,
      fat: roundedFat,
    };
    savePersonalProfile(draftProfile, nextGoals);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.replace(params.returnTo === 'profile' ? '/(tabs)/profile' : '/(tabs)');
  };

  return (
    <Page keyboardAware>
      <View style={logicalStyle(styles.headerRow)}>
        {personalProfile ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tx('رجوع')}
            onPress={() => router.back()}
            style={logicalStyle(styles.backButton)}
          >
            <Feather name="arrow-right" size={20} color={colors.foreground} />
          </Pressable>
        ) : null}
        <View style={logicalStyle(styles.headingWrap)}>
          <Heading
            title={personalProfile ? tx('ملفك الصحي') : tx('خلّنا نضبط أهدافك')}
            subtitle={tx('أدخل بياناتك لحساب السعرات والماكروز ومؤشر كتلة الجسم')}
          />
        </View>
      </View>

      <Card style={logicalStyle(styles.privacyCard)}>
        <Feather name="lock" size={16} color={colors.accentForeground} />
        <Text style={logicalStyle([styles.privacyText, { color: colors.accentForeground }])}>
          {tx('بياناتك الصحية تُحفظ على هذا الجهاز، وتقدر تعدّلها لاحقًا.')}</Text>
      </Card>

      <Card style={logicalStyle(styles.formCard)}>
        <SectionTitle>{tx('بياناتك الأساسية')}</SectionTitle>
        <View style={logicalStyle(styles.fieldGrid)}>
          <View style={logicalStyle(styles.halfField)}>
            <Field
              label={tx('العمر (سنة)')}
              value={age}
              onChangeText={setAge}
              keyboardType="number-pad"
              placeholder={tx('مثال: 28')}
              testID="profile-age"
            />
          </View>
          <View style={logicalStyle(styles.halfField)}>
            <Field
              label={tx('الطول (سم)')}
              value={heightCm}
              onChangeText={setHeightCm}
              keyboardType="decimal-pad"
              placeholder={tx('مثال: 175')}
              testID="profile-height"
            />
          </View>
          <View style={logicalStyle(styles.halfField)}>
            <Field
              label={tx('الوزن الحالي (كغ)')}
              value={currentWeightKg}
              onChangeText={setCurrentWeightKg}
              keyboardType="decimal-pad"
              placeholder={tx('مثال: 82.5')}
              testID="profile-current-weight"
            />
          </View>
          <View style={logicalStyle(styles.halfField)}>
            <Field
              label={tx('الوزن المستهدف (اختياري)')}
              value={targetWeightKg}
              onChangeText={setTargetWeightKg}
              keyboardType="decimal-pad"
              placeholder={tx('مثال: 75')}
              testID="profile-target-weight"
            />
          </View>
        </View>

        <View style={logicalStyle(styles.choiceSection)}>
          <View style={logicalStyle(styles.choiceHeading)}>
            <Text style={logicalStyle([styles.choiceTitle, { color: colors.foreground }])}>{tx('الجنس المستخدم للمعادلة')}</Text>
            <Text style={logicalStyle([styles.choiceHint, { color: colors.mutedForeground }])}>{tx('للحساب فقط؛ اختر «يدوي» إذا تفضّل تحديد الأهداف بنفسك')}</Text>
          </View>
          <View style={logicalStyle(styles.choiceRow)}>
            <ChoiceChip label={tx('ذكر')} value="male" selected={sexForFormula} onSelect={setSexForFormula} />
            <ChoiceChip label={tx('أنثى')} value="female" selected={sexForFormula} onSelect={setSexForFormula} />
            <ChoiceChip label={tx('يدوي')} value="manual" selected={sexForFormula} onSelect={setSexForFormula} />
          </View>
        </View>

        <View style={logicalStyle(styles.choiceSection)}>
          <View style={logicalStyle(styles.choiceHeading)}>
            <Text style={logicalStyle([styles.choiceTitle, { color: colors.foreground }])}>{tx('نشاطك اليومي')}</Text>
          </View>
          <View style={logicalStyle(styles.activityGrid)}>
            {ACTIVITY_OPTIONS.map((option) => (
              <Pressable
                key={option.value}
                accessibilityRole="button"
                accessibilityState={{ selected: activityLevel === option.value }}
                onPress={() => setActivityLevel(option.value)}
                style={logicalStyle([
                  styles.activityOption,
                  {
                    backgroundColor: activityLevel === option.value ? colors.accent : colors.card,
                    borderColor: activityLevel === option.value ? colors.accentForeground : colors.border,
                  },
                ])}
              >
                <Text style={logicalStyle([styles.activityLabel, { color: activityLevel === option.value ? colors.accentForeground : colors.foreground }])}>
                  {option.label}
                </Text>
                <Text style={logicalStyle([styles.activityDetail, { color: colors.mutedForeground }])}>{option.detail}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={logicalStyle(styles.choiceSection)}>
          <View style={logicalStyle(styles.choiceHeading)}>
            <Text style={logicalStyle([styles.choiceTitle, { color: colors.foreground }])}>{tx('هدفك')}</Text>
          </View>
          <View style={logicalStyle(styles.choiceRow)}>
            <ChoiceChip label={tx('نزول وزن')} value="lose" selected={goal} onSelect={setGoal} />
            <ChoiceChip label={tx('المحافظة')} value="maintain" selected={goal} onSelect={setGoal} />
            <ChoiceChip label={tx('زيادة وزن')} value="gain" selected={goal} onSelect={setGoal} />
          </View>
        </View>
      </Card>

      <Card style={logicalStyle(styles.metricsCard)}>
        <View style={logicalStyle(styles.cardHeadingRow)}>
          <Text style={logicalStyle([styles.metricCaption, { color: colors.mutedForeground }])}>{tx('تقدير أولي وليس تشخيصًا طبيًا')}</Text>
          <SectionTitle>{tx('مؤشراتك اليومية')}</SectionTitle>
        </View>
        <View style={logicalStyle(styles.metricGrid)}>
          <View style={logicalStyle([styles.metricTile, { backgroundColor: colors.secondary }])}>
            <Text style={logicalStyle([styles.metricValue, { color: colors.secondaryForeground }])}>{bmi === null ? '—' : bmi.toFixed(1)}</Text>
            <Text style={logicalStyle([styles.metricName, { color: colors.mutedForeground }])}>BMI</Text>
            {bmi !== null && numericAge >= 13 && numericAge <= 100 ? (
              <Text style={logicalStyle([styles.metricCategory, { color: colors.secondaryForeground }])}>
                {bmiCategory(bmi, numericAge)}
              </Text>
            ) : null}
          </View>
          <View style={logicalStyle([styles.metricTile, { backgroundColor: colors.accent }])}>
            <Text style={logicalStyle([styles.metricValue, { color: colors.accentForeground }])}>
              {estimate ? `${Math.round(estimate.bmr).toLocaleString(uiLocale())}` : '—'}
            </Text>
            <Text style={logicalStyle([styles.metricName, { color: colors.mutedForeground }])}>{tx('BMR · الأيض الأساسي')}</Text>
          </View>
          <View style={logicalStyle([styles.metricTile, { backgroundColor: colors.muted }])}>
            <Text style={logicalStyle([styles.metricValue, { color: colors.foreground }])}>
              {estimate ? `${Math.round(estimate.maintenanceCalories).toLocaleString(uiLocale())}` : '—'}
            </Text>
            <Text style={logicalStyle([styles.metricName, { color: colors.mutedForeground }])}>{tx('سعرات المحافظة')}</Text>
          </View>
        </View>
        {bmi !== null && numericAge >= 13 && numericAge <= 100 ? (
          <BmiInterpretation bmi={bmi} age={numericAge} />
        ) : null}
        {numericAge > 0 && numericAge < 18 ? (
          <Text style={logicalStyle([styles.explainText, { color: colors.mutedForeground }])}>
            {tx('للذين أعمارهم أقل من 18 سنة، لا نستخدم معادلة السعرات للبالغين؛ أدخل أهدافك يدويًا بمساعدة مختص.')}</Text>
        ) : !estimate ? (
          <Text style={logicalStyle([styles.explainText, { color: colors.mutedForeground }])}>
            {tx('أكمل بياناتك واختر نشاطك وهدفك. اختر ذكرًا أو أنثى لحساب BMR، أو «يدوي» لتحديد الأهداف بنفسك.')}</Text>
        ) : (
          <Text style={logicalStyle([styles.explainText, { color: colors.mutedForeground }])}>
            {tx('تقدير السعرات يتغير حسب نشاطك وهدفك؛ يمكنك تعديل كل رقم قبل الحفظ.')}</Text>
        )}
      </Card>

      <Card style={logicalStyle(styles.goalsCard)}>
        <View style={logicalStyle(styles.cardHeadingRow)}>
          {estimate ? (
            <Pressable
              accessibilityRole="button"
              onPress={useEstimatedTargets}
              style={logicalStyle([styles.estimateButton, { backgroundColor: colors.secondary }])}
              testID="use-estimated-goals"
            >
              <Feather name="refresh-cw" size={13} color={colors.secondaryForeground} />
              <Text style={logicalStyle([styles.estimateButtonText, { color: colors.secondaryForeground }])}>{tx('استخدم التقدير')}</Text>
            </Pressable>
          ) : <SmallTag label={tx('تقدر تعدّلها')} />}
          <View style={logicalStyle(styles.alignEnd)}>
            <SectionTitle>{tx('أهداف السعرات والماكروز')}</SectionTitle>
            <Text style={logicalStyle([styles.choiceHint, { color: colors.mutedForeground }])}>
              {targetsEdited ? tx('قيمك اليدوية') : tx('تقديرات قابلة للتعديل')}
            </Text>
          </View>
        </View>
        <View style={logicalStyle(styles.goalGrid)}>
          <View style={logicalStyle(styles.goalField)}>
            <Field
              label={tx('السعرات (kcal)')}
              value={calories}
              editable={false}
              hint={tx('تُحسب تلقائيًا من البروتين والكربوهيدرات والدهون.')}
              testID="setup-goal-calories"
            />
          </View>
          <View style={logicalStyle(styles.goalField)}>
            <Field label={tx('البروتين (غ)')} value={protein} onChangeText={(value) => updateMacroTarget('protein', value)} keyboardType="decimal-pad" testID="setup-goal-protein" />
          </View>
          <View style={logicalStyle(styles.goalField)}>
            <Field label={tx('الكربوهيدرات (غ)')} value={carbs} onChangeText={(value) => updateMacroTarget('carbs', value)} keyboardType="decimal-pad" testID="setup-goal-carbs" />
          </View>
          <View style={logicalStyle(styles.goalField)}>
            <Field label={tx('الدهون (غ)')} value={fat} onChangeText={(value) => updateMacroTarget('fat', value)} keyboardType="decimal-pad" testID="setup-goal-fat" />
          </View>
        </View>
        <Text style={logicalStyle([styles.explainText, { color: colors.mutedForeground }])}>
          {targetsEdited
            ? tx('هذه أهدافك الحالية ويمكنك تغييرها متى ما أردت.')
            : tx('اقترحنا الأرقام من بياناتك؛ غيّر أي قيمة لتناسبك.')}
        </Text>
      </Card>

      <ActionButton
        title={personalProfile ? tx('حفظ التعديلات') : tx('احفظ بياناتي وابدأ')}
        onPress={save}
        icon={<Feather name="check" size={17} color={colors.primaryForeground} />}
        disabled={!ready}
        testID="save-profile-setup"
      />
      <Text style={logicalStyle([styles.disclaimer, { color: colors.mutedForeground }])}>
        {tx('تقديرات السعرات وBMI عامة وقد لا تناسب الحالات الصحية الخاصة أو الحمل أو الرياضيين. استشر مختصًا عند الحاجة.')}</Text>
    </Page>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 8 },
  backButton: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  headingWrap: { flex: 1 },
  privacyCard: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, paddingVertical: 12 },
  privacyText: { flex: 1, fontSize: 11, lineHeight: 17, textAlign: 'right' },
  formCard: { gap: 18 },
  fieldGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10 },
  halfField: { width: '48%', flexGrow: 1 },
  choiceSection: { gap: 9 },
  choiceHeading: { alignItems: 'flex-end', gap: 3 },
  choiceTitle: { fontSize: 13, fontWeight: '800', textAlign: 'right' },
  choiceHint: { fontSize: 10, textAlign: 'right' },
  choiceRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 7 },
  choiceChip: { borderWidth: 1, borderRadius: 14, minHeight: 40, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  choiceText: { fontSize: 12, fontWeight: '700' },
  activityGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
  activityOption: { borderWidth: 1, borderRadius: 14, width: '48%', flexGrow: 1, padding: 11, gap: 4, alignItems: 'flex-end' },
  activityLabel: { fontSize: 12, fontWeight: '800', textAlign: 'right' },
  activityDetail: { fontSize: 10, textAlign: 'right' },
  metricsCard: { gap: 14 },
  cardHeadingRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  metricCaption: { fontSize: 9, textAlign: 'left' },
  metricGrid: { flexDirection: 'row-reverse', gap: 8 },
  metricTile: { flex: 1, minHeight: 84, borderRadius: 14, padding: 9, alignItems: 'flex-end', justifyContent: 'center', gap: 3 },
  metricValue: { fontSize: 17, fontWeight: '800', textAlign: 'right' },
  metricName: { fontSize: 9, textAlign: 'right' },
  metricCategory: { fontSize: 9, textAlign: 'right' },
  explainText: { fontSize: 10, lineHeight: 16, textAlign: 'right' },
  goalsCard: { gap: 14 },
  alignEnd: { flex: 1, alignItems: 'flex-end', gap: 4 },
  estimateButton: { flexDirection: 'row-reverse', alignItems: 'center', gap: 5, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 10 },
  estimateButtonText: { fontSize: 10, fontWeight: '700' },
  goalGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10 },
  goalField: { width: '48%', flexGrow: 1 },
  disclaimer: { fontSize: 10, lineHeight: 16, textAlign: 'right' },
});
