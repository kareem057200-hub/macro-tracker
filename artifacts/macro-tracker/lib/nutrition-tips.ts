export type NutritionTipCategory = 'myth' | 'practice';

export type NutritionTip = {
  id: string;
  category: NutritionTipCategory;
  title: { ar: string; en: string };
  question: { ar: string; en: string };
  truth: { ar: string; en: string };
  action: { ar: string; en: string };
  source: string;
  sourceUrl: string;
};

export const NUTRITION_TIPS: NutritionTip[] = [
  {
    id: 'late-meals',
    category: 'myth',
    title: { ar: 'الأكل بعد الساعة 8', en: 'Eating after 8 p.m.' },
    question: { ar: 'هل وقت الوجبة وحده يحدد زيادة الوزن؟', en: 'Does meal timing alone determine weight gain?' },
    truth: {
      ar: 'ما فيه ساعة سحرية تنطبق على الجميع. توازن الطاقة ونمط الأكل على المدى الطويل يؤثران في تغيّر الوزن؛ وقد يؤثر التوقيت أيضًا في الجوع والنوم والالتزام عند بعض الأشخاص.',
      en: 'There is no universal magic cut-off time. Energy balance and your overall eating pattern over time influence weight change; timing may also affect hunger, sleep, or consistency for some people.',
    },
    action: {
      ar: 'إذا أكلت متأخرًا، سجّل الوجبة كالمعتاد. اختر توقيتًا يساعدك على النوم والالتزام بدل منع الطعام لمجرد الساعة.',
      en: 'If you eat late, log the meal as usual. Choose timing that supports sleep and consistency rather than avoiding food just because of the clock.',
    },
    source: 'Current Diabetes Reports · NIH / PMC',
    sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9010393/',
  },
  {
    id: 'lemon-water',
    category: 'myth',
    title: { ar: 'ماء الليمون وحرق الدهون', en: 'Lemon water and fat loss' },
    question: { ar: 'هل الليمون أو الماء الدافئ يذيب الدهون؟', en: 'Does lemon or warm water melt body fat?' },
    truth: {
      ar: 'لا يوجد مشروب يذيب الدهون بحد ذاته. الليمون قد يجعل الماء ألذ وأسهل للشرب، لكنه لا يحرق الدهون مباشرة.',
      en: 'No drink melts body fat on its own. Lemon can make water more appealing, but it does not directly burn fat.',
    },
    action: {
      ar: 'اشربه إذا تحب طعمه كطريقة للترطيب، لا كبديل عن عادات الأكل والحركة.',
      en: 'Drink it if you enjoy the taste and it helps you hydrate, not as a replacement for eating and activity habits.',
    },
    source: 'Northwestern Medicine',
    sourceUrl: 'https://www.nm.org/healthbeat/healthy-tips/nutrition/is-drinking-lemon-water-good-for-you',
  },
  {
    id: 'belly-exercises',
    category: 'myth',
    title: { ar: 'تمارين البطن والكرش', en: 'Ab exercises and belly fat' },
    question: { ar: 'هل تمارين البطن تحرق دهون البطن وحدها؟', en: 'Do ab exercises burn belly fat specifically?' },
    truth: {
      ar: 'تمارين البطن تقوّي عضلات الجذع وتحسّن قدرتك عليها، لكنها لا تضمن أن نزول الدهون سيكون من البطن وحدها؛ توزيع النزول يختلف بين الأشخاص.',
      en: 'Ab exercises strengthen your core, but they cannot guarantee fat loss from your belly alone. Where fat comes off varies from person to person.',
    },
    action: {
      ar: 'درّب الجذع لأنه مفيد للقوة، واجمعه مع حركة وتمارين مقاومة تناسبك بدل مطاردة تمرين واحد.',
      en: 'Train your core for strength, and combine it with activity and resistance training that suits you instead of relying on one exercise.',
    },
    source: 'The Conversation · exercise science explainer',
    sourceUrl: 'https://theconversation.com/spot-reduction-why-exercise-probably-cant-help-you-target-fatty-areas-of-the-body-194283',
  },
  {
    id: 'sweat',
    category: 'myth',
    title: { ar: 'العرق ليس مقياس الحرق', en: 'Sweat is not a calorie meter' },
    question: { ar: 'هل كثرة التعرّق تعني حرق سعرات أكثر؟', en: 'Does sweating more mean you burned more calories?' },
    truth: {
      ar: 'العرق وسيلة لتبريد الجسم، وتتأثر كميته بالحرارة والجو وغيرهما. نزول الوزن مباشرة بعد التمرين قد يكون ماءً فقده الجسم، وليس دهونًا.',
      en: 'Sweating cools your body, and how much you sweat depends on heat, environment, and other factors. An immediate post-workout drop may be water, not body fat.',
    },
    action: {
      ar: 'لا تستخدم الملابس الثقيلة أو الساونا لمطاردة رقم أقل. اهتم بالترطيب وقيّم التمرين بانتظامك وقدرتك، لا بكمية العرق.',
      en: 'Do not use heavy clothing or a sauna to chase a lower number. Hydrate and judge exercise by consistency and ability, not sweat volume.',
    },
    source: 'Cleveland Clinic',
    sourceUrl: 'https://health.clevelandclinic.org/does-sweating-burn-calories',
  },
  {
    id: 'scale-fluctuation',
    category: 'practice',
    title: { ar: 'قراءة الميزان تتغيّر يوميًا', en: 'Scale readings change day to day' },
    question: { ar: 'هل زيادة بسيطة من يوم لآخر تعني اكتساب دهون؟', en: 'Does a small overnight increase mean you gained body fat?' },
    truth: {
      ar: 'الوزن يتأثر بالماء والطعام والهضم والملح والتمرين وعوامل أخرى. قراءة واحدة لا تكشف وحدها تغيّر الدهون أو نجاحك.',
      en: 'Weight is affected by water, food, digestion, sodium, exercise, and other factors. One reading alone cannot show a change in body fat or your progress.',
    },
    action: {
      ar: 'إذا كان الوزن مناسبًا لك، قِسه في ظروف متشابهة وراقب الاتجاه عبر أسابيع. ويمكنك متابعة عاداتك أو قياسات أخرى بدل التركيز على رقم يوم واحد.',
      en: 'If weighing works for you, measure under similar conditions and look at the trend over weeks. You can also track habits or other measures instead of focusing on one day.',
    },
    source: 'Cleveland Clinic',
    sourceUrl: 'https://health.clevelandclinic.org/weight-fluctuations',
  },
  {
    id: 'carbs',
    category: 'myth',
    title: { ar: 'مو لازم تقطع النشويات', en: 'You do not have to cut carbs' },
    question: { ar: 'هل كل الكربوهيدرات سيئة أو تسبب زيادة الوزن؟', en: 'Are all carbohydrates unhealthy or weight-gaining?' },
    truth: {
      ar: 'الكربوهيدرات تشمل أطعمة مختلفة مثل الفاكهة والبقول والحبوب. نوع الطعام وجودته ونمط أكلك أهم من تصنيف كل النشويات على أنها سيئة.',
      en: 'Carbohydrates include varied foods such as fruit, beans, and grains. Food quality and your overall eating pattern matter more than labelling all carbs as bad.',
    },
    action: {
      ar: 'نوّع واختر مصادر غنية بالألياف مثل البقول والحبوب الكاملة والفواكه والخضار، وعدّل الكمية بما يناسب احتياجك.',
      en: 'Choose a variety of fiber-rich sources such as beans, whole grains, fruit, and vegetables, and adjust portions to your needs.',
    },
    source: 'Mayo Clinic',
    sourceUrl: 'https://www.mayoclinic.org/healthy-lifestyle/nutrition-and-healthy-eating/in-depth/carbohydrates/art-20045705',
  },
  {
    id: 'balanced-plate',
    category: 'practice',
    title: { ar: 'قسّم الطبق كدليل مرن', en: 'Use the plate as a flexible guide' },
    question: { ar: 'كيف أبدأ بوجبة متوازنة بدون حساب معقّد؟', en: 'How can I build a balanced meal without complicated math?' },
    truth: {
      ar: 'نموذج الطبق طريقة بصرية للتخطيط، وليس وصفة إلزامية أو احتياجًا موحدًا لكل شخص.',
      en: 'A plate model is a visual planning tool, not a strict prescription or a one-size-fits-all requirement.',
    },
    action: {
      ar: 'كنقطة بداية، اجعل نصف الطبق خضارًا وفاكهة، وربعه حبوبًا كاملة، وربعه مصدر بروتين؛ وعدّل ذلك حسب احتياجك وثقافتك وحالتك الصحية.',
      en: 'As a starting point, fill half the plate with vegetables and fruit, one quarter with whole grains, and one quarter with protein. Adapt it to your needs, culture, and health.',
    },
    source: 'Harvard T.H. Chan School of Public Health',
    sourceUrl: 'https://www.hsph.harvard.edu/nutritionsource/healthy-eating-plate/',
  },
  {
    id: 'raw-cooked',
    category: 'practice',
    title: { ar: 'نيء أم مطبوخ؟ سجّل الحالة نفسها', en: 'Raw or cooked? Match the food state' },
    question: { ar: 'لماذا تختلف القيم لكل 100 غرام بين النيء والمطبوخ؟', en: 'Why can nutrition per 100 g differ between raw and cooked foods?' },
    truth: {
      ar: 'الطبخ قد يغيّر وزن الطعام بسبب فقدان الماء أو امتصاصه؛ لذلك قد تختلف القيم لكل 100 غرام حتى لو بقيت مكونات الوجبة نفسها.',
      en: 'Cooking can change food weight as it loses or absorbs water. That can change values per 100 g even when the meal’s ingredients are otherwise the same.',
    },
    action: {
      ar: 'طابق وزن الكمية مع المرجع: إذا وزنتها نيئة اختر مرجعًا نيئًا، وإذا وزنتها بعد الطبخ اختر مرجعًا مطبوخًا. وسجّل الزيت والصوص منفصلين عند الحاجة.',
      en: 'Match the amount to its reference: use a raw entry for a raw weight and a cooked entry for a cooked weight. Log oil and sauces separately when needed.',
    },
    source: 'USDA FoodData Central',
    sourceUrl: 'https://fdc.nal.usda.gov/',
  },
];

export function getDailyNutritionTip(date = new Date()): NutritionTip {
  const dayOfYear = Math.floor(
    (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(date.getFullYear(), 0, 0)) /
      86_400_000,
  );
  return NUTRITION_TIPS[(dayOfYear - 1) % NUTRITION_TIPS.length];
}
