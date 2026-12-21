'use no memo';
import { tx, useUiLanguage, uiLocale, logicalStyle } from '@/lib/i18n';
import { Feather } from '@/components/SafeFeather';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Keyboard, Platform, Pressable, StatusBar, StyleSheet, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMacro, type Goals } from '@/context/MacroContext';
import { AppText as Text, AppTextInput } from '@/components/AppTypography';
import {
  bmiCategory,
  bmiExplanation,
  calculateBmi,
  calculateMacroCalories,
  isUnhealthyLossGoal, calculateNutritionEstimate,
  type PersonalProfile,
} from '@/lib/nutrition-calculations';
import { parseDecimalInput } from '@/lib/number-input';
import { startupMark } from '@/lib/startup-metrics';
import palette from '@/constants/colors';

const lightPalette = palette.themes.forest.light;
const C = {
  background: lightPalette.background,
  paper: lightPalette.card,
  ink: lightPalette.foreground,
  secondary: lightPalette.mutedForeground,
  green: lightPalette.primary,
  paleGreen: lightPalette.accent,
  border: lightPalette.border,
  field: lightPalette.card,
  surfaceAlt: lightPalette.muted,
};

type ChoiceProps<T extends string> = {
  label: string;
  value: T;
  selected: T | null;
  onSelect: (value: T) => void;
  testID?: string;
};

const ACTIVITY_OPTIONS: Array<{ value: PersonalProfile['activityLevel']; label: string; detail: string }> = [
  { value: 'sedentary', get label() { return tx('قليل'); }, get detail() { return tx('جلوس معظم اليوم'); } },
  { value: 'light', get label() { return tx('خفيف'); }, get detail() { return tx('حركة أو تمرين خفيف'); } },
  { value: 'moderate', get label() { return tx('متوسط'); }, get detail() { return tx('تمرين 3–5 أيام'); } },
  { value: 'high', get label() { return tx('مرتفع'); }, get detail() { return tx('تمرين قوي أغلب الأيام'); } },
];
const STEP_TITLES = ['بياناتك الأساسية', 'نشاطك اليومي', 'هدفك', 'أهداف السعرات والماكروز'];

function ChoiceChip<T extends string>({ label, value, selected, onSelect, testID }: ChoiceProps<T>) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: selected === value }}
      accessibilityLabel={label}
      testID={testID}
      onPress={() => onSelect(value)}
      style={logicalStyle(({ pressed }) => [
        styles.choiceChip,
        { backgroundColor: selected === value ? C.green : C.paper, borderColor: selected === value ? C.green : C.border, opacity: pressed ? 0.82 : 1 },
      ])}
    >
      <Text style={logicalStyle([styles.choiceText, { color: selected === value ? C.paper : C.ink }])}>{label}</Text>
    </Pressable>
  );
}

function FormField({
  label,
  value,
  onChangeText,
  keyboardType = 'decimal-pad',
  placeholder,
  testID,
  editable = true,
  hint,
}: {
  label: string;
  value: string;
  onChangeText?: (value: string) => void;
  keyboardType?: 'number-pad' | 'decimal-pad';
  placeholder?: string;
  testID: string;
  editable?: boolean;
  hint?: string;
}) {
  return (
    <View style={logicalStyle(styles.fieldWrap)}>
      <Text style={logicalStyle(styles.fieldLabel)}>{label}</Text>
      <AppTextInput
        value={value}
        onChangeText={onChangeText}
        editable={editable}
        keyboardType={keyboardType}
        placeholder={placeholder}
        placeholderTextColor={C.secondary}
        accessibilityLabel={label}
        accessibilityHint={hint}
        testID={testID}
        selectTextOnFocus
        style={logicalStyle([styles.input, { color: C.ink, backgroundColor: editable ? C.field : C.paleGreen }])}
      />
      {hint ? <Text style={logicalStyle(styles.fieldHint)}>{hint}</Text> : null}
    </View>
  );
}

export default function ProfileSetupScreen() {
  useUiLanguage();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ returnTo?: string }>();
  const { ready, personalProfile, goals, savePersonalProfile } = useMacro();
  useEffect(() => { if (ready) startupMark('interactive'); }, [ready]);

  const [step, setStep] = useState(0);
  const [age, setAge] = useState(personalProfile ? String(personalProfile.age) : '');
  const [heightCm, setHeightCm] = useState(personalProfile ? String(personalProfile.heightCm) : '');
  const [currentWeightKg, setCurrentWeightKg] = useState(personalProfile ? String(personalProfile.currentWeightKg) : '');
  const [targetWeightKg, setTargetWeightKg] = useState(personalProfile?.targetWeightKg ? String(personalProfile.targetWeightKg) : '');
  const [sexForFormula, setSexForFormula] = useState<PersonalProfile['sexForFormula'] | null>(personalProfile?.sexForFormula ?? null);
  const [activityLevel, setActivityLevel] = useState<PersonalProfile['activityLevel'] | null>(personalProfile?.activityLevel ?? null);
  const [goal, setGoal] = useState<PersonalProfile['goal'] | null>(personalProfile?.goal ?? null);
  const [calories, setCalories] = useState(String(calculateMacroCalories(goals)));
  const [protein, setProtein] = useState(String(goals.protein));
  const [carbs, setCarbs] = useState(String(goals.carbs));
  const [fat, setFat] = useState(String(goals.fat));
  const [planStage, setPlanStage] = useState<'editing' | 'calculating' | 'ready'>('editing');
  const [planMessageIndex, setPlanMessageIndex] = useState(0);
  const [readyGoals, setReadyGoals] = useState<Goals | null>(null);
  const messageOpacity = useRef(new Animated.Value(1)).current;
  const planMessages = [
    tx('جارٍ تحليل بياناتك…'),
    tx('نحسب لك سعراتك والماكروز المناسبة لهدفك…'),
    tx('خطتك الشخصية جاهزة!'),
  ];
  const [targetsEdited, setTargetsEdited] = useState(
    Boolean(personalProfile) || goals.calories !== 2000 || goals.protein !== 130 || goals.carbs !== 220 || goals.fat !== 65,
  );

  useEffect(() => {
    if (planStage !== 'calculating') return;
    messageOpacity.setValue(0);
    Animated.timing(messageOpacity, {
      toValue: 1,
      duration: 280,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
    const timer = setTimeout(() => {
      if (planMessageIndex >= planMessages.length - 1) {
        setPlanStage('ready');
      } else {
        setPlanMessageIndex((index) => index + 1);
      }
    }, 800);
    return () => clearTimeout(timer);
  }, [messageOpacity, planMessageIndex, planMessages.length, planStage]);

  const numericAge = parseDecimalInput(age) ?? Number.NaN;
  const numericHeight = parseDecimalInput(heightCm) ?? Number.NaN;
  const numericWeight = parseDecimalInput(currentWeightKg) ?? Number.NaN;
  const numericTargetWeight = targetWeightKg.trim()
    ? parseDecimalInput(targetWeightKg) ?? Number.NaN
    : undefined;

  const bmi = useMemo(() => {
    if (!Number.isFinite(numericHeight) || !Number.isFinite(numericWeight) || numericHeight < 100 || numericHeight > 240 || numericWeight < 25 || numericWeight > 350) return null;
    return calculateBmi(numericWeight, numericHeight);
  }, [numericHeight, numericWeight]);

  const draftProfile = useMemo<PersonalProfile | null>(() => {
    if (!Number.isInteger(numericAge) || numericAge < 13 || numericAge > 100 ||
      !Number.isFinite(numericHeight) || numericHeight < 100 || numericHeight > 240 ||
      !Number.isFinite(numericWeight) || numericWeight < 25 || numericWeight > 350 ||
      !sexForFormula || !activityLevel || !goal) return null;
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

  const estimate = useMemo(() => draftProfile ? calculateNutritionEstimate(draftProfile) : null, [draftProfile]);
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
    if (values.some((item) => item === null || item < 0)) setCalories('');
    else setCalories(String(calculateMacroCalories({ protein: values[0]!, carbs: values[1]!, fat: values[2]! })));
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
    if (numericTargetWeight !== undefined && (!Number.isFinite(numericTargetWeight) || numericTargetWeight < 25 || numericTargetWeight > 350)) {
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
    if (!personalProfile && params.returnTo !== 'profile') {
      setReadyGoals(nextGoals);
      setPlanMessageIndex(0);
      setPlanStage('calculating');
      return;
    }
    router.replace(params.returnTo === 'profile' ? '/(tabs)/profile' : '/(tabs)');
  };

  const continueStep = () => {
    if (step === 0 && (
      !Number.isInteger(numericAge) || numericAge < 13 || numericAge > 100 ||
      !Number.isFinite(numericHeight) || numericHeight < 100 || numericHeight > 240 ||
      !Number.isFinite(numericWeight) || numericWeight < 25 || numericWeight > 350
    )) {
      Alert.alert(tx('أكمل بياناتك'), tx('أدخل العمر والطول والوزن الحالي ضمن النطاقات الموضحة.'));
      return;
    }
    if (step === 0 && numericTargetWeight !== undefined &&
      (!Number.isFinite(numericTargetWeight) || numericTargetWeight < 25 || numericTargetWeight > 350)) {
      Alert.alert(tx('تحقق من الوزن المستهدف'), tx('أدخل وزنًا مستهدفًا بين 25 و350 كغ أو اتركه فارغًا.'));
      return;
    }
    if (step === 1 && (!sexForFormula || !activityLevel)) {
      Alert.alert(tx('أكمل اختياراتك'), tx('حدد طريقة حساب الأيض ومستوى نشاطك.'));
      return;
    }
    if (step === 2 && !goal) {
      Alert.alert(tx('أكمل اختياراتك'), tx('اختر الهدف الذي يناسبك.'));
      return;
    }
    if (step < 3) {
      Keyboard.dismiss();
      Haptics.selectionAsync().catch(() => {});
      setStep((current) => current + 1);
    } else save();
  };

  const topInset = Platform.OS === 'web' ? 20 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 24 : insets.bottom;
  const title = personalProfile ? tx('ملفك الصحي') : tx('خلّنا نضبط أهدافك');
  const destination = params.returnTo === 'profile' ? '/(tabs)/profile' : '/(tabs)';

  if (planStage !== 'editing') {
    const shownGoals = readyGoals ?? goals;
    return (
      <View style={logicalStyle([styles.screen, { backgroundColor: C.background, paddingTop: topInset, paddingBottom: bottomInset }])}>
        <StatusBar barStyle="dark-content" backgroundColor={C.background} />
        <View style={logicalStyle(styles.planReveal)}>
          {planStage === 'calculating' ? (
            <>
              <ActivityIndicator color={C.green} size="large" />
              <Animated.View style={logicalStyle({ opacity: messageOpacity })}>
                <Text accessibilityLiveRegion="polite" style={logicalStyle(styles.planMessage)}>
                  {planMessages[planMessageIndex]}
                </Text>
              </Animated.View>
            </>
          ) : (
            <View style={logicalStyle(styles.planReadyCard)} testID="profile-plan-ready">
              <Text accessibilityRole="header" style={logicalStyle(styles.planReadyTitle)}>{tx('خطتك الشخصية جاهزة!')}</Text>
              <Text style={logicalStyle(styles.planReadyIntro)}>{tx('هذه أهداف يومية أولية يمكنك تعديلها لاحقًا.')}</Text>
              <View style={logicalStyle(styles.planGoals)}>
                {([
                  [tx('السعرات'), `${shownGoals.calories.toLocaleString('en-US')} ${tx('سعرة')}`],
                  [tx('البروتين'), `${shownGoals.protein} ${tx('غ')}`],
                  [tx('الكربوهيدرات'), `${shownGoals.carbs} ${tx('غ')}`],
                  [tx('الدهون'), `${shownGoals.fat} ${tx('غ')}`],
                ] as const).map(([label, value]) => (
                  <View key={label} style={logicalStyle(styles.planGoalRow)}>
                    <Text style={logicalStyle(styles.planGoalValue)}>{value}</Text>
                    <Text style={logicalStyle(styles.planGoalLabel)}>{label}</Text>
                  </View>
                ))}
              </View>
              <Text style={logicalStyle(styles.planDisclaimer)}>{tx('التقدير إرشادي وليس تشخيصًا طبيًا؛ عدّل الأهداف حسب ما يناسبك.')}</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.replace(destination)}
                style={logicalStyle(styles.planStartButton)}
                testID="start-first-day"
              >
                <Text style={logicalStyle(styles.planStartText)}>{tx('ابدأ يومك الأول')}</Text>
                <Feather name="arrow-left" size={19} color={C.paper} />
              </Pressable>
            </View>
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={logicalStyle([styles.screen, { backgroundColor: C.background, paddingTop: topInset }])}>
      <StatusBar barStyle="dark-content" backgroundColor={C.background} />
      <View style={logicalStyle(styles.topbar)}>
        {personalProfile ? (
          <Pressable accessibilityRole="button" accessibilityLabel={tx('رجوع')} testID="profile-setup-back" onPress={() => router.back()} style={logicalStyle(styles.iconButton)}>
            <Feather name="arrow-right" size={20} color={C.ink} />
          </Pressable>
        ) : <View style={logicalStyle(styles.iconButton)} />}
        <Text style={logicalStyle(styles.brand)}>{tx('ماكروز')}</Text>
        <Text style={logicalStyle(styles.editLabel)}>{personalProfile ? tx('تعديل') : tx('إعداد سريع')}</Text>
      </View>

      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={tx('الخطوة {0} من {1}', step + 1, 4)}
        accessibilityValue={{ min: 1, max: 4, now: step + 1 }}
        style={logicalStyle(styles.progressRow)}
      >
        {STEP_TITLES.map((label, index) => (
          <View key={label} style={logicalStyle(styles.progressItem)}>
            <View style={logicalStyle([styles.progressTrack, { backgroundColor: index <= step ? C.green : C.border }])} />
            <Text style={logicalStyle([styles.progressLabel, { color: index === step ? C.green : C.secondary }])}>
              {tx('الخطوة {0} من {1}', index + 1, 4)}
            </Text>
          </View>
        ))}
      </View>

      <KeyboardAwareScrollViewCompat
        style={logicalStyle(styles.scroll)}
        contentContainerStyle={logicalStyle([styles.content, { paddingBottom: bottomInset + 30 }])}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        bottomOffset={78 + bottomInset}
        showsVerticalScrollIndicator={false}
      >
        <View style={logicalStyle(styles.heading)}>
          <Text style={logicalStyle(styles.eyebrow)}>{title}</Text>
          <Text accessibilityRole="header" style={logicalStyle(styles.title)}>{tx(STEP_TITLES[step])}</Text>
          <Text style={logicalStyle(styles.subtitle)}>
            {step === 0 ? tx('أدخل بياناتك لحساب السعرات والماكروز ومؤشر كتلة الجسم') :
            step === 1 ? tx('حدد طريقة حساب الأيض ومستوى نشاطك.') :
                step === 2 ? tx('أنت تبني أسلوب حياة يناسبك، وليس سباقًا مع أحد.') :
                  tx('تقديرات أولية يمكنك تعديلها قبل الحفظ.')}
          </Text>
        </View>

        {step === 0 && (
          <View style={logicalStyle(styles.card)}>
            <View style={logicalStyle(styles.fieldGrid)}>
              <View style={logicalStyle(styles.halfField)}>
                <FormField label={tx('العمر (سنة)')} value={age} onChangeText={setAge} keyboardType="number-pad" placeholder={tx('مثال: 28')} testID="profile-age" />
              </View>
              <View style={logicalStyle(styles.halfField)}>
                <FormField label={tx('الطول (سم)')} value={heightCm} onChangeText={setHeightCm} placeholder={tx('مثال: 175')} testID="profile-height" />
              </View>
              <View style={logicalStyle(styles.halfField)}>
                <FormField label={tx('الوزن الحالي (كغ)')} value={currentWeightKg} onChangeText={setCurrentWeightKg} placeholder={tx('مثال: 82.5')} testID="profile-current-weight" />
              </View>
              <View style={logicalStyle(styles.halfField)}>
                <FormField label={tx('الوزن المستهدف (اختياري)')} value={targetWeightKg} onChangeText={setTargetWeightKg} placeholder={tx('مثال: 75')} testID="profile-target-weight" />
              </View>
            </View>
          </View>
        )}

        {step === 1 && (
          <View style={logicalStyle(styles.card)}>
            <Text style={logicalStyle(styles.sectionTitle)}>{tx('الجنس المستخدم للمعادلة')}</Text>
            <Text style={logicalStyle(styles.sectionHint)}>{tx('للحساب فقط؛ اختر «يدوي» إذا تفضّل تحديد الأهداف بنفسك')}</Text>
            <View style={logicalStyle(styles.choiceRow)}>
              <ChoiceChip label={tx('ذكر')} value="male" selected={sexForFormula} onSelect={setSexForFormula} testID="formula-sex-male" />
              <ChoiceChip label={tx('أنثى')} value="female" selected={sexForFormula} onSelect={setSexForFormula} testID="formula-sex-female" />
              <ChoiceChip label={tx('يدوي')} value="manual" selected={sexForFormula} onSelect={setSexForFormula} testID="formula-sex-manual" />
            </View>
            <View style={logicalStyle(styles.divider)} />
            <Text style={logicalStyle(styles.sectionTitle)}>{tx('نشاطك اليومي')}</Text>
            <View style={logicalStyle(styles.activityGrid)}>
              {ACTIVITY_OPTIONS.map((option) => {
                const selected = activityLevel === option.value;
                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="button"
                    accessibilityLabel={`${option.label}. ${option.detail}`}
                    accessibilityState={{ selected }}
                    testID={`activity-${option.value}`}
                    onPress={() => setActivityLevel(option.value)}
                    style={logicalStyle([styles.activityOption, { backgroundColor: selected ? C.paleGreen : C.paper, borderColor: selected ? C.green : C.border }])}
                  >
                    <View style={logicalStyle(styles.activityTopline)}>
                      <View style={logicalStyle([styles.selectionMark, { borderColor: selected ? C.green : C.border, backgroundColor: selected ? C.green : 'transparent' }])}>
                        {selected ? <Feather name="check" size={12} color={C.paper} /> : null}
                      </View>
                      <Text style={logicalStyle(styles.activityLabel)}>{option.label}</Text>
                    </View>
                    <Text style={logicalStyle(styles.activityDetail)}>{option.detail}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {step === 2 && (
          <View style={logicalStyle(styles.card)}>
            {draftProfile && isUnhealthyLossGoal(draftProfile) ? (
              <Text accessibilityRole="alert" testID="unhealthy-goal-warning" style={logicalStyle([styles.noteText, { color: '#B3261E', fontWeight: '800' }])}>{tx('تحذير: هذا الهدف غير صحي. لن نحسب له عجزًا في السعرات.')}</Text>
            ) : null}
            {([
              { value: 'lose', label: tx('نزول وزن'), detail: tx('هدف تدريجي يراعي نشاطك الحالي') },
              { value: 'maintain', label: tx('المحافظة'), detail: tx('استقرار قريب من وزنك الحالي') },
              { value: 'gain', label: tx('زيادة وزن'), detail: tx('زيادة مدروسة حسب احتياجك') },
            ] as const).map((item) => {
              const selected = goal === item.value;
              return (
                <Pressable
                  key={item.value}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.label}. ${item.detail}`}
                  accessibilityState={{ selected }}
                  testID={`goal-${item.value}`}
                  onPress={() => setGoal(item.value)}
                  style={logicalStyle([styles.goalOption, { borderColor: selected ? C.green : C.border, backgroundColor: selected ? C.paleGreen : C.paper }])}
                >
                  <View style={logicalStyle([styles.selectionMark, { borderColor: selected ? C.green : C.border, backgroundColor: selected ? C.green : 'transparent' }])}>
                    {selected ? <Feather name="check" size={12} color={C.paper} /> : null}
                  </View>
                  <View style={logicalStyle(styles.goalCopy)}>
                    <Text style={logicalStyle(styles.goalLabel)}>{item.label}</Text>
                    <Text style={logicalStyle(styles.goalDetail)}>{item.detail}</Text>
                  </View>
                  <Feather name={item.value === 'lose' ? 'trending-down' : item.value === 'gain' ? 'trending-up' : 'minus'} size={19} color={selected ? C.green : C.secondary} />
                </Pressable>
              );
            })}
          </View>
        )}

        {step === 3 && (
          <>
            {draftProfile && isUnhealthyLossGoal(draftProfile) ? (
              <Text accessibilityRole="alert" testID="unhealthy-goal-warning" style={logicalStyle([styles.noteText, { color: '#B3261E', fontWeight: '800' }])}>{tx('تحذير: هذا الهدف غير صحي. لن نحسب له عجزًا في السعرات.')}</Text>
            ) : null}
            <View style={logicalStyle(styles.metricCard)}>
              <View style={logicalStyle(styles.metricHeader)}>
                <View>
                  <Text style={logicalStyle(styles.metricOverline)}>{tx('تقدير أولي وليس تشخيصًا طبيًا')}</Text>
                  <Text style={logicalStyle(styles.sectionTitle)}>{tx('مؤشراتك اليومية')}</Text>
                </View>
                <View style={logicalStyle(styles.bmiBadge)}>
                  <Text style={logicalStyle(styles.bmiValue)}>{bmi === null ? '—' : bmi.toFixed(1)}</Text>
                  <Text style={logicalStyle(styles.bmiCaption)}>BMI</Text>
                </View>
              </View>
              {bmi !== null && numericAge >= 13 && numericAge <= 100 ? (
                <Text style={logicalStyle(styles.categoryText)}>{bmiCategory(bmi, numericAge)}</Text>
              ) : null}
              {bmi !== null && numericAge >= 13 && numericAge <= 100 ? (
                <View style={logicalStyle(styles.bmiExplanation)}>
                  <Feather name="info" size={15} color={C.green} />
                  <Text style={logicalStyle(styles.bmiExplanationText)}>{bmiExplanation(bmi, numericAge)}</Text>
                </View>
              ) : null}
              <View style={logicalStyle(styles.metricRow)}>
                <Metric label={tx('BMR · الأيض الأساسي')} value={estimate ? `${Math.round(estimate.bmr).toLocaleString('en-US')}` : '—'} />
                <Metric label={tx('سعرات المحافظة')} value={estimate ? `${Math.round(estimate.maintenanceCalories).toLocaleString('en-US')}` : '—'} />
              </View>
              {numericAge > 0 && numericAge < 18 ? (
                <Text style={logicalStyle(styles.noteText)}>{tx('للذين أعمارهم أقل من 18 سنة، لا نستخدم معادلة السعرات للبالغين؛ أدخل أهدافك يدويًا بمساعدة مختص.')}</Text>
              ) : !estimate ? (
                <Text style={logicalStyle(styles.noteText)}>{tx('أكمل بياناتك واختر نشاطك وهدفك. اختر ذكرًا أو أنثى لحساب BMR، أو «يدوي» لتحديد الأهداف بنفسك.')}</Text>
              ) : (
                <Text style={logicalStyle(styles.noteText)}>{tx('تقدير السعرات يتغير حسب نشاطك وهدفك؛ يمكنك تعديل كل رقم قبل الحفظ.')}</Text>
              )}
              {estimate && estimate.goals.calories < 1200 ? (
                <Text style={logicalStyle(styles.noteText)} testID="low-calorie-estimate-note">
                  {tx('التقدير أقل من 1200 سعرة؛ راجعه مع مختص قبل اعتماده.')}
                </Text>
              ) : null}
            </View>
            <View style={logicalStyle(styles.card)}>
              <View style={logicalStyle(styles.targetsHeader)}>
                <View style={logicalStyle(styles.targetHeadingCopy)}>
                  <Text style={logicalStyle(styles.sectionTitle)}>{tx('أهداف السعرات والماكروز')}</Text>
                  <Text style={logicalStyle(styles.sectionHint)}>{targetsEdited ? tx('قيمك اليدوية') : tx('تقديرات قابلة للتعديل')}</Text>
                </View>
                {estimate ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={tx('استخدم التقدير')} testID="use-estimated-goals" onPress={useEstimatedTargets} style={logicalStyle(styles.estimateButton)}>
                    <Feather name="refresh-cw" size={13} color={C.green} />
                    <Text style={logicalStyle(styles.estimateText)}>{tx('استخدم التقدير')}</Text>
                  </Pressable>
                ) : null}
              </View>
              <View style={logicalStyle(styles.fieldGrid)}>
                <View style={logicalStyle(styles.halfField)}>
                  <FormField label={tx('السعرات (kcal)')} value={calories} editable={false} hint={tx('تُحسب تلقائيًا من البروتين والكربوهيدرات والدهون.')} testID="setup-goal-calories" />
                </View>
                <View style={logicalStyle(styles.halfField)}>
                  <FormField label={tx('البروتين (غ)')} value={protein} onChangeText={(value) => updateMacroTarget('protein', value)} testID="setup-goal-protein" />
                </View>
                <View style={logicalStyle(styles.halfField)}>
                  <FormField label={tx('الكربوهيدرات (غ)')} value={carbs} onChangeText={(value) => updateMacroTarget('carbs', value)} testID="setup-goal-carbs" />
                </View>
                <View style={logicalStyle(styles.halfField)}>
                  <FormField label={tx('الدهون (غ)')} value={fat} onChangeText={(value) => updateMacroTarget('fat', value)} testID="setup-goal-fat" />
                </View>
              </View>
              <Text style={logicalStyle(styles.noteText)}>{targetsEdited ? tx('هذه أهدافك الحالية ويمكنك تغييرها متى ما أردت.') : tx('اقترحنا الأرقام من بياناتك؛ غيّر أي قيمة لتناسبك.')}</Text>
            </View>
          </>
        )}

        <View style={logicalStyle(styles.actions)}>
          {step > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tx('السابق')}
              testID="profile-setup-previous"
              onPress={() => {
                Keyboard.dismiss();
                setStep((current) => Math.max(0, current - 1));
              }}
              style={logicalStyle(styles.backAction)}
            >
              <Feather name="arrow-right" size={19} color={C.green} />
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={step === 3 ? (personalProfile ? tx('حفظ التعديلات') : tx('احفظ بياناتي وابدأ')) : tx('التالي')}
            accessibilityState={{ disabled: !ready }}
            disabled={!ready}
            onPress={continueStep}
            testID={step === 3 ? 'save-profile-setup' : 'profile-setup-next'}
            style={logicalStyle(({ pressed }) => [styles.primaryAction, { opacity: !ready ? 0.55 : pressed ? 0.88 : 1 }])}
          >
            <Text style={logicalStyle(styles.primaryActionText)}>
              {step === 3 ? (personalProfile ? tx('حفظ التعديلات') : tx('احفظ بياناتي وابدأ')) : tx('التالي')}
            </Text>
            <Feather name={step === 3 ? 'check' : 'arrow-left'} size={19} color={C.paper} />
          </Pressable>
        </View>
        {step === 3 ? <Text style={logicalStyle(styles.disclaimer)}>{tx('تقديرات السعرات وBMI عامة وقد لا تناسب الحالات الصحية الخاصة أو الحمل أو الرياضيين. استشر مختصًا عند الحاجة.')}</Text> : null}
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={logicalStyle(styles.metricTile)}>
      <Text style={logicalStyle(styles.metricValue)}>{value}</Text>
      <Text style={logicalStyle(styles.metricLabel)}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  planReveal: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22, gap: 24 },
  planMessage: { color: C.ink, fontSize: 20, lineHeight: 30, fontWeight: '800', textAlign: 'center', writingDirection: 'rtl' },
  planReadyCard: { width: '100%', borderRadius: 24, borderWidth: 1, borderColor: C.border, backgroundColor: C.paper, padding: 18, gap: 14 },
  planReadyTitle: { color: C.ink, fontSize: 22, fontWeight: '900', textAlign: 'right', writingDirection: 'rtl' },
  planReadyIntro: { color: C.secondary, fontSize: 12, lineHeight: 19, textAlign: 'right', writingDirection: 'rtl' },
  planGoals: { gap: 8 },
  planGoalRow: { minHeight: 42, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: C.border, paddingHorizontal: 3 },
  planGoalLabel: { color: C.secondary, fontSize: 12, textAlign: 'right', writingDirection: 'rtl' },
  planGoalValue: { color: C.ink, fontSize: 15, fontWeight: '800', textAlign: 'left' },
  planDisclaimer: { color: C.secondary, fontSize: 10, lineHeight: 16, textAlign: 'right', writingDirection: 'rtl' },
  planStartButton: { minHeight: 52, borderRadius: 16, backgroundColor: C.green, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8 },
  planStartText: { color: C.paper, fontSize: 14, fontWeight: '900', textAlign: 'center' },
  topbar: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 7 },
  iconButton: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 21 },
  brand: { color: C.green, fontSize: 18, fontWeight: '900', letterSpacing: 0.2 },
  editLabel: { color: C.secondary, fontSize: 12, fontWeight: '700', minWidth: 60, textAlign: 'left', writingDirection: 'rtl' },
  progressRow: { flexDirection: 'row-reverse', gap: 7, paddingHorizontal: 22, paddingTop: 8, paddingBottom: 12 },
  progressItem: { flex: 1, alignItems: 'flex-end', gap: 6 },
  progressTrack: { width: '100%', height: 4, borderRadius: 4 },
  progressLabel: { fontSize: 10, fontWeight: '700', textAlign: 'right' },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 22, paddingTop: 12, gap: 15 },
  heading: { alignItems: 'flex-end', gap: 6, marginBottom: 1 },
  eyebrow: { color: C.green, fontSize: 12, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  title: { color: C.ink, fontSize: 27, lineHeight: 35, fontWeight: '900', textAlign: 'right', writingDirection: 'rtl' },
  subtitle: { color: C.secondary, fontSize: 13, lineHeight: 20, textAlign: 'right', writingDirection: 'rtl' },
  card: { backgroundColor: C.paper, borderColor: C.border, borderWidth: 1, borderRadius: 22, padding: 16, gap: 15 },
  metricCard: { backgroundColor: C.paper, borderColor: C.border, borderWidth: 1, borderRadius: 22, padding: 16, gap: 12 },
  fieldGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 12 },
  halfField: { width: '47%', flexGrow: 1 },
  fieldWrap: { gap: 7 },
  fieldLabel: { color: C.ink, fontSize: 12, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  input: { minHeight: 50, borderRadius: 15, borderWidth: 1, borderColor: C.border, paddingHorizontal: 13, fontSize: 16, textAlign: 'right', writingDirection: 'rtl' },
  fieldHint: { color: C.secondary, fontSize: 10, lineHeight: 15, textAlign: 'right', writingDirection: 'rtl' },
  sectionTitle: { color: C.ink, fontSize: 15, fontWeight: '900', textAlign: 'right', writingDirection: 'rtl' },
  sectionHint: { color: C.secondary, fontSize: 10, lineHeight: 15, textAlign: 'right', writingDirection: 'rtl' },
  choiceRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
  choiceChip: { minHeight: 42, borderWidth: 1, borderRadius: 15, paddingHorizontal: 15, alignItems: 'center', justifyContent: 'center' },
  choiceText: { fontSize: 13, fontWeight: '800' },
  divider: { height: 1, backgroundColor: C.border },
  activityGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 9 },
  activityOption: { width: '47%', flexGrow: 1, minHeight: 76, padding: 12, borderWidth: 1, borderRadius: 16, justifyContent: 'center', gap: 7 },
  activityTopline: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 7 },
  selectionMark: { width: 21, height: 21, borderWidth: 1.5, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  activityLabel: { flex: 1, color: C.ink, fontSize: 13, fontWeight: '900', textAlign: 'right', writingDirection: 'rtl' },
  activityDetail: { color: C.secondary, fontSize: 10, lineHeight: 15, textAlign: 'right', writingDirection: 'rtl' },
  goalOption: { flexDirection: 'row-reverse', minHeight: 74, borderWidth: 1, borderRadius: 17, paddingHorizontal: 13, paddingVertical: 12, alignItems: 'center', gap: 12 },
  goalCopy: { flex: 1, alignItems: 'flex-end', gap: 4 },
  goalLabel: { color: C.ink, fontSize: 15, fontWeight: '900', textAlign: 'right', writingDirection: 'rtl' },
  goalDetail: { color: C.secondary, fontSize: 11, textAlign: 'right', writingDirection: 'rtl' },
  metricHeader: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  metricOverline: { color: C.secondary, fontSize: 9, textAlign: 'right', marginBottom: 5, writingDirection: 'rtl' },
  bmiBadge: { width: 66, height: 66, borderRadius: 22, backgroundColor: C.paleGreen, alignItems: 'center', justifyContent: 'center' },
  bmiValue: { color: C.green, fontSize: 22, fontWeight: '900' },
  bmiCaption: { color: C.secondary, fontSize: 9, fontWeight: '700' },
  categoryText: { color: C.green, fontSize: 11, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  bmiExplanation: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 8, borderRadius: 14, padding: 11, backgroundColor: C.paleGreen },
  bmiExplanationText: { flex: 1, color: C.green, fontSize: 11, lineHeight: 17, textAlign: 'right', writingDirection: 'rtl' },
  metricRow: { flexDirection: 'row-reverse', gap: 9 },
  metricTile: { flex: 1, minHeight: 70, borderRadius: 15, backgroundColor: C.surfaceAlt, alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: 11, gap: 4 },
  metricValue: { color: C.ink, fontSize: 18, fontWeight: '900', textAlign: 'right' },
  metricLabel: { color: C.secondary, fontSize: 9, lineHeight: 13, textAlign: 'right', writingDirection: 'rtl' },
  noteText: { color: C.secondary, fontSize: 10, lineHeight: 16, textAlign: 'right', writingDirection: 'rtl' },
  targetsHeader: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  targetHeadingCopy: { flex: 1, alignItems: 'flex-end', gap: 4 },
  estimateButton: { flexDirection: 'row-reverse', alignItems: 'center', gap: 5, minHeight: 36, borderRadius: 12, paddingHorizontal: 10, backgroundColor: C.paleGreen },
  estimateText: { color: C.green, fontSize: 10, fontWeight: '800' },
  actions: { flexDirection: 'row-reverse', gap: 10, marginTop: 1 },
  backAction: { width: 54, minHeight: 54, borderRadius: 18, borderWidth: 1, borderColor: C.border, backgroundColor: C.paper, alignItems: 'center', justifyContent: 'center' },
  primaryAction: { flex: 1, minHeight: 54, borderRadius: 18, backgroundColor: C.green, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 9 },
  primaryActionText: { color: C.paper, fontSize: 15, fontWeight: '900', textAlign: 'center' },
  disclaimer: { color: C.secondary, fontSize: 9, lineHeight: 15, textAlign: 'right', writingDirection: 'rtl' },
});
