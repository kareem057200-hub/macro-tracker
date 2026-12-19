import type { DiaryEntry, Goals, WeightEntry, WorkoutSession } from '@/context/MacroContext';
import type { PersonalProfile } from '@/lib/nutrition-calculations';

export type WeeklyReviewData = {
  period: { start: string; end: string; completeDays: 7 };
  logging: {
    foodDaysWithEntries: number;
    foodDaysWithUsableNutrition: number;
    foodEntryCount: number;
    foodEntriesIncludedInNutrition: number;
    foodConfidenceCounts: { high: number; medium: number; low: number; unknown: number };
    foodAveragesOnLoggedDays: {
      calories: number;
      proteinG: number;
      carbsG: number;
      fatG: number;
    } | null;
    loggedDayTotals: Array<{
      date: string;
      entries: number;
      calories: number;
      proteinG: number;
      carbsG: number;
      fatG: number;
    }>;
    dailyGoals: Goals;
  };
  weight: {
    readings: number;
    firstKg: number | null;
    lastKg: number | null;
    recordedChangeKg: number | null;
    spanDays: number;
    trendQuality: 'limited' | 'usable' | 'no-comparison';
  };
  training: {
    completedSessions: number;
    trainingDays: number;
    completedNonCardioSets: number;
    sessionsWithCatalogCardio: number;
    daysWithCatalogCardio: number;
    selfReportedModerateMinutes: number | null;
    selfReportedVigorousMinutes: number | null;
    moderateEquivalentMinutes: number | null;
    dailyActivityOutsideApp: 'not-measured';
  };
  ageGroup: 'under18' | '18to64' | '65plus' | 'unknown';
  goal: PersonalProfile['goal'] | null;
};

export type WeeklyReviewInputs = {
  today: string;
  entries: readonly (Pick<DiaryEntry, 'date' | 'calories' | 'protein' | 'carbs' | 'fat'> & {
    food?: { nutritionConfidence?: 'high' | 'medium' | 'low'; nutritionIsApproximate?: boolean };
  })[];
  goals: Goals;
  weightLogs: readonly Pick<WeightEntry, 'date' | 'kilograms'>[];
  workoutSessions: readonly WorkoutSession[];
  profile: Pick<PersonalProfile, 'age' | 'goal'> | null;
  isCardioExercise: (libraryId?: string) => boolean;
};

function dateKeyFromDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function shiftDateKey(dateKey: string, offset: number) {
  const date = new Date(`${dateKey}T12:00:00`);
  date.setDate(date.getDate() + offset);
  return dateKeyFromDate(date);
}

function localDateKeyFromTimestamp(value: string) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? dateKeyFromDate(date) : null;
}

function roundOne(value: number) {
  return Math.round(value * 10) / 10;
}

function ageGroup(age: number | undefined): WeeklyReviewData['ageGroup'] {
  if (typeof age !== 'number' || !Number.isFinite(age) || age < 0) return 'unknown';
  if (age < 18) return 'under18';
  if (age < 65) return '18to64';
  return '65plus';
}

export function buildWeeklyReviewData(input: WeeklyReviewInputs): WeeklyReviewData {
  const period = {
    start: shiftDateKey(input.today, -7),
    end: shiftDateKey(input.today, -1),
    completeDays: 7 as const,
  };
  const inPeriod = (date: string) => date >= period.start && date <= period.end;
  const entriesInPeriod = input.entries.filter((entry) => inPeriod(entry.date));
  const confidenceFor = (entry: WeeklyReviewInputs['entries'][number]) =>
    entry.food?.nutritionIsApproximate || entry.food?.nutritionConfidence === 'low'
      ? 'low'
      : entry.food?.nutritionConfidence ?? 'unknown';
  const foodConfidenceCounts = {
    high: entriesInPeriod.filter((entry) => confidenceFor(entry) === 'high').length,
    medium: entriesInPeriod.filter((entry) => confidenceFor(entry) === 'medium').length,
    low: entriesInPeriod.filter((entry) => confidenceFor(entry) === 'low').length,
    unknown: entriesInPeriod.filter((entry) => confidenceFor(entry) === 'unknown').length,
  };
  const nutritionEntries = entriesInPeriod.filter((entry) => confidenceFor(entry) !== 'low');
  const loggedDayTotals = [...new Set(nutritionEntries.map((entry) => entry.date))]
    .sort()
    .map((date) => {
      const dayEntries = nutritionEntries.filter((entry) => entry.date === date);
      return {
        date,
        entries: dayEntries.length,
        calories: roundOne(dayEntries.reduce((sum, entry) => sum + entry.calories, 0)),
        proteinG: roundOne(dayEntries.reduce((sum, entry) => sum + entry.protein, 0)),
        carbsG: roundOne(dayEntries.reduce((sum, entry) => sum + entry.carbs, 0)),
        fatG: roundOne(dayEntries.reduce((sum, entry) => sum + entry.fat, 0)),
      };
    });
  const loggedFoodEntryCount = entriesInPeriod.length;
  const foodDaysWithEntries = new Set(entriesInPeriod.map((entry) => entry.date)).size;
  const averages = loggedDayTotals.length
    ? {
        calories: roundOne(loggedDayTotals.reduce((sum, day) => sum + day.calories, 0) / loggedDayTotals.length),
        proteinG: roundOne(loggedDayTotals.reduce((sum, day) => sum + day.proteinG, 0) / loggedDayTotals.length),
        carbsG: roundOne(loggedDayTotals.reduce((sum, day) => sum + day.carbsG, 0) / loggedDayTotals.length),
        fatG: roundOne(loggedDayTotals.reduce((sum, day) => sum + day.fatG, 0) / loggedDayTotals.length),
      }
    : null;

  const weights = input.weightLogs
    .filter((entry) => inPeriod(entry.date) && Number.isFinite(entry.kilograms) && entry.kilograms > 0)
    .sort((a, b) => a.date.localeCompare(b.date));
  const firstWeight = weights[0];
  const lastWeight = weights.at(-1);
  const weightSpanDays = firstWeight && lastWeight
    ? Math.max(0, Math.round(
        (new Date(`${lastWeight.date}T12:00:00`).getTime() -
          new Date(`${firstWeight.date}T12:00:00`).getTime()) / 86_400_000,
      ))
    : 0;
  const weightTrendQuality: WeeklyReviewData['weight']['trendQuality'] = weights.length < 2
    ? 'no-comparison'
    : weights.length >= 3 && weightSpanDays >= 5
      ? 'usable'
      : 'limited';

  const completedSessions = input.workoutSessions.flatMap((session) => {
    const date = localDateKeyFromTimestamp(session.completedAt ?? '');
    if (!date || !inPeriod(date)) return [];
    const completedExercises = session.exercises.flatMap((exercise) => {
      const sets = exercise.sets.filter((set) => set.completed);
      return sets.length ? [{ exercise, sets }] : [];
    });
    return completedExercises.length ? [{ date, exercises: completedExercises }] : [];
  });
  const trainingDays = new Set(completedSessions.map((session) => session.date));
  const cardioSessions = completedSessions.filter((session) =>
    session.exercises.some(({ exercise }) => input.isCardioExercise(exercise.libraryId)),
  );
  const cardioDays = new Set(cardioSessions.map((session) => session.date));
  const completedNonCardioSets = completedSessions.reduce((total, session) =>
    total + session.exercises.reduce((exerciseTotal, { exercise, sets }) =>
      exerciseTotal + (input.isCardioExercise(exercise.libraryId) ? 0 : sets.length), 0),
  0);

  return {
    period,
    logging: {
      foodDaysWithEntries,
      foodDaysWithUsableNutrition: loggedDayTotals.length,
      foodEntryCount: loggedFoodEntryCount,
      foodEntriesIncludedInNutrition: nutritionEntries.length,
      foodConfidenceCounts,
      foodAveragesOnLoggedDays: averages,
      loggedDayTotals,
      dailyGoals: input.goals,
    },
    weight: {
      readings: weights.length,
      firstKg: firstWeight?.kilograms ?? null,
      lastKg: lastWeight?.kilograms ?? null,
      recordedChangeKg: firstWeight && lastWeight
        ? roundOne(lastWeight.kilograms - firstWeight.kilograms)
        : null,
      spanDays: weightSpanDays,
      trendQuality: weightTrendQuality,
    },
    training: {
      completedSessions: completedSessions.length,
      trainingDays: trainingDays.size,
      completedNonCardioSets,
      sessionsWithCatalogCardio: cardioSessions.length,
      daysWithCatalogCardio: cardioDays.size,
      selfReportedModerateMinutes: null,
      selfReportedVigorousMinutes: null,
      moderateEquivalentMinutes: null,
      dailyActivityOutsideApp: 'not-measured',
    },
    ageGroup: ageGroup(input.profile?.age),
    goal: input.profile?.goal ?? null,
  };
}

export function hasWeeklyReviewBehaviorData(data: WeeklyReviewData) {
  return data.logging.foodEntriesIncludedInNutrition > 0 ||
    data.weight.readings > 0 ||
    data.training.completedSessions > 0;
}

export function parseCardioMinutesInput(value: string): number | null | 'invalid' {
  const normalized = value.trim()
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)));
  if (!normalized) return null;
  if (!/^\d{1,4}$/.test(normalized)) return 'invalid';
  const minutes = Number(normalized);
  return Number.isSafeInteger(minutes) && minutes <= 1000 ? minutes : 'invalid';
}

export function withSelfReportedCardioMinutes(
  data: WeeklyReviewData,
  moderateMinutes: number | null,
  vigorousMinutes: number | null,
): WeeklyReviewData {
  const valid = (value: number | null) =>
    value === null || (Number.isSafeInteger(value) && value >= 0 && value <= 1000);
  if (!valid(moderateMinutes) || !valid(vigorousMinutes)) {
    throw new Error('Cardio minutes must be whole numbers from 0 to 1000.');
  }
  return {
    ...data,
    training: {
      ...data.training,
      selfReportedModerateMinutes: moderateMinutes,
      selfReportedVigorousMinutes: vigorousMinutes,
      moderateEquivalentMinutes: moderateMinutes !== null && vigorousMinutes !== null
        ? moderateMinutes + 2 * vigorousMinutes
        : null,
    },
  };
}

export function makeWeeklyReviewPrompt(data: WeeklyReviewData, language: 'ar' | 'en') {
  const json = JSON.stringify(data, null, 2);
  if (language === 'en') {
    const cardioGuidance = data.training.moderateEquivalentMinutes === null
      ? 'The user did not provide both moderate and vigorous cardio minutes. Say the records are insufficient to decide whether cardio should increase; ask for the missing minutes and do not guess.'
      : `The user self-reported moderateEquivalentMinutes=${data.training.moderateEquivalentMinutes} for the full week (moderate minutes + twice vigorous minutes). If ageGroup is 18to64 or 65plus, compare cautiously with the WHO adult baseline of 150 moderate-equivalent minutes; distinguish self-report from app-recorded sessions. If below the population guideline, suggest only a gradual, optional increase if safe. If at or above it, do not automatically recommend more. If under18 or unknown, do not make an adult-target decision.`;
    return [
      'Review my last seven complete days using only the structured records below.',
      'The food diary may be incomplete: averages use logged days only; missing days are unknown, not zero or fasting. Do not call this adherence or infer full-day intake. Low-confidence food entries were excluded from nutrient totals; report that exclusion if relevant. Unknown-confidence values are unverified and must be treated cautiously.',
      'Weight readings are scale readings, not body-fat measurements. Only describe a trend when trendQuality is usable; otherwise call the sample limited.',
      'Workout sessions are only those completed in the app. Cardio exercise counts are catalog-tagged sessions/days, not minutes. App-recorded cardio duration is unavailable; optional minutes entered by the user are self-reported. Daily activity outside the app may also be missing. Never invent or infer minutes from session duration.',
      cardioGuidance,
      'Give a concise, evidence-grounded review: (1) what the records show, with exact counts/numbers and coverage; (2) one or two practical next-week actions; (3) a clear cardio decision and reason. Do not recommend increasing cardio just because of a one-week weight change.',
      'Use the goal only if provided. Do not prescribe a calorie reduction from incomplete logging. If ageGroup is under18, do not apply adult targets or weight-loss advice. If ageGroup is unknown, state that age-specific exercise targets cannot be personalized.',
      'For adults, the WHO general aerobic baseline is 150 minutes of moderate activity or 75 minutes of vigorous activity per week (or an equivalent mix); it is a population guideline, not a personalized medical prescription. Cite WHO by name and link this source when relevant: https://www.emro.who.int/health-education/physical-activity/recommended-levels-of-physical-activity-for-health.html. Keep advice gradual and non-medical.',
      'Return in clear English with headings: Weekly read, Cardio decision, Next week. State when data is insufficient.',
      'Structured records:',
      json,
    ].join('\n\n');
  }
  const cardioGuidance = data.training.moderateEquivalentMinutes === null
    ? 'لم يقدّم المستخدم دقائقي النشاط المتوسط والقوي معًا. قل إن السجلات لا تكفي لتحديد هل ينبغي زيادة الكارديو، واطلب الدقائق الناقصة ولا تخمّن.'
    : `أدخل المستخدم بنفسه moderateEquivalentMinutes=${data.training.moderateEquivalentMinutes} للأسبوع كاملًا (دقائق المتوسط + ضعفي دقائق القوي). إذا كانت ageGroup تساوي 18to64 أو 65plus، فقارن بحذر مع الحد العام للبالغين من منظمة الصحة العالمية: 150 دقيقة مكافئة للنشاط المتوسط؛ ميّز بين الإبلاغ الذاتي والجلسات المسجلة في التطبيق. إذا كان أقل من الإرشاد السكاني، اقترح زيادة اختيارية تدريجية فقط إذا كانت آمنة. إذا بلغه أو تجاوزه فلا توصي تلقائيًا بالمزيد. إذا كان العمر دون 18 أو مجهولًا، لا تصدر حكمًا مبنيًا على هدف البالغين.`;
  return [
    'راجع الأيام السبعة المكتملة الماضية اعتمادًا فقط على السجلات المنظمة أدناه.',
    'قد يكون سجل الطعام غير مكتمل: المتوسطات محسوبة للأيام المسجلة فقط؛ الأيام بلا سجلات مجهولة وليست صفرًا أو صيامًا. لا تصف ذلك بالالتزام ولا تستنتج أن تسجيل اليوم كامل. استُبعدت الأطعمة منخفضة الثقة من مجاميع التغذية؛ اذكر ذلك عند الحاجة. القيم مجهولة الثقة غير موثقة ويجب التعامل معها بحذر.',
    'قراءات الوزن هي أرقام ميزان وليست قياسًا للدهون. لا تصف اتجاهًا إلا إذا كانت trendQuality تساوي usable؛ وإلا فاذكر أن العينة محدودة.',
    'جلسات التمرين هي المكتملة والمسجلة في التطبيق فقط. عدد جلسات الكارديو يعني تمارين موسومة في المكتبة، وليس دقائق. مدة الكارديو غير مسجلة آليًا؛ الدقائق الاختيارية التي يدخلها المستخدم إبلاغ ذاتي. وقد لا يشمل السجل النشاط اليومي خارج التطبيق. لا تخترع الدقائق ولا تستنتجها من مدة الجلسة.',
    cardioGuidance,
    'قدّم مراجعة موجزة مبنية على الأرقام: (1) ما تظهره السجلات مع الأعداد والتغطية؛ (2) خطوة أو خطوتان عمليتان للأسبوع القادم؛ (3) قرار واضح عن الكارديو وسببه. لا توصي بزيادة الكارديو لمجرد تغير الوزن خلال أسبوع.',
    'استخدم الهدف فقط إن كان مسجلًا. لا تقترح خفض السعرات من تسجيل ناقص. إذا كانت ageGroup تساوي under18 فلا تستخدم أهداف البالغين ولا نصائح إنقاص الوزن. إذا كان العمر مجهولًا، وضّح أن الهدف العمري للنشاط لا يمكن تخصيصه.',
    'للبالغين، الإرشاد العام لمنظمة الصحة العالمية هو 150 دقيقة نشاط متوسط أو 75 دقيقة قوي أسبوعيًا (أو مزيج مكافئ)؛ هو إرشاد سكاني وليس وصفة طبية فردية. اذكر منظمة الصحة العالمية وأرفق هذا المصدر عند الاستشهاد: https://www.emro.who.int/health-education/physical-activity/recommended-levels-of-physical-activity-for-health.html. اجعل النصيحة تدريجية وغير طبية.',
    'أجب بعربية واضحة بعناوين: قراءة الأسبوع، قرار الكارديو، الأسبوع القادم. صرّح عندما لا تكفي البيانات.',
    'السجلات المنظمة:',
    json,
  ].join('\n\n');
}
