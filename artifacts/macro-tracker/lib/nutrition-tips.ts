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
  {
    id: 'protein-sources',
    category: 'practice',
    title: { ar: 'البروتين له مصادر كثيرة', en: 'Protein comes from many foods' },
    question: { ar: 'هل أحتاج اللحم أو مسحوق البروتين دائمًا؟', en: 'Do I always need meat or protein powder?' },
    truth: {
      ar: 'البروتين موجود في أطعمة نباتية وحيوانية مثل البقول والبيض والسمك والدواجن واللبن والمكسرات. لا يوجد مصدر واحد يناسب الجميع، وقد تختلف الاحتياجات حسب الشخص.',
      en: 'Protein comes from both plant and animal foods, including beans, eggs, fish, poultry, yogurt, and nuts. No single source suits everyone, and individual needs can differ.',
    },
    action: {
      ar: 'نوّع المصادر بما يناسب ذوقك وميزانيتك وحالتك الصحية. الطعام العادي يكفي كثيرًا من الناس، والمكمل ليس شرطًا تلقائيًا.',
      en: 'Choose a variety that fits your preferences, budget, and health. Ordinary foods are enough for many people; a supplement is not automatically necessary.',
    },
    source: 'Harvard T.H. Chan School of Public Health',
    sourceUrl: 'https://nutritionsource.hsph.harvard.edu/what-should-you-eat/protein/',
  },
  {
    id: 'fiber-gradually',
    category: 'practice',
    title: { ar: 'زِد الألياف بالتدريج', en: 'Increase fiber gradually' },
    question: { ar: 'كيف أضيف أليافًا أكثر بدون إزعاج مفاجئ؟', en: 'How can I add more fiber without a sudden change?' },
    truth: {
      ar: 'الألياف موجودة في الخضار والفواكه والبقول والحبوب الكاملة، وتدعم حركة الهضم. الزيادة السريعة قد تسبب غازات أو انتفاخًا لبعض الناس.',
      en: 'Fiber is found in vegetables, fruit, beans, and whole grains, and supports digestion. A sudden increase can cause gas or bloating for some people.',
    },
    action: {
      ar: 'أضف مصدرًا واحدًا غنيًا بالألياف كل مرة، وزِد الكمية تدريجيًا مع شرب سوائل مناسبة لك. إذا لديك حالة هضمية، اتبع إرشاد مختصك.',
      en: 'Add one fiber-rich food at a time and increase gradually, with fluids appropriate for you. If you have a digestive condition, follow your clinician’s advice.',
    },
    source: 'Mayo Clinic',
    sourceUrl: 'https://www.mayoclinic.org/healthy-lifestyle/nutrition-and-healthy-eating/in-depth/fiber/art-20043983',
  },
  {
    id: 'food-label-serving',
    category: 'practice',
    title: { ar: 'انتبه لحجم الحصة على الملصق', en: 'Check the serving size on labels' },
    question: { ar: 'هل القيم المكتوبة تخص العبوة كاملة؟', en: 'Do the listed nutrition values cover the whole package?' },
    truth: {
      ar: 'القيم في بطاقة المنتج تكون عادةً للحصة المكتوبة، وقد تحتوي العبوة على أكثر من حصة. وحجم الحصة على الملصق ليس توصية بكمية يجب أن تأكلها.',
      en: 'Nutrition values are usually shown per listed serving, and a package may contain more than one serving. The label serving size is not a recommendation for how much to eat.',
    },
    action: {
      ar: 'راجع عدد الحصص في العبوة وقارن ما أكلته بحجم الحصة؛ إذا أكلت حصتين فالقيم تكون تقريبًا ضعف قيم حصة واحدة.',
      en: 'Check servings per package and compare what you ate with the listed serving. Two servings provide about twice the values shown for one.',
    },
    source: 'U.S. Food and Drug Administration',
    sourceUrl: 'https://www.fda.gov/food/nutrition-facts-label/serving-size-nutrition-facts-label',
  },
  {
    id: 'hydration-needs',
    category: 'myth',
    title: { ar: 'ما فيه رقم ماء يناسب الجميع', en: 'There is no single water target for everyone' },
    question: { ar: 'هل يجب على كل شخص شرب الكمية نفسها يوميًا؟', en: 'Does everyone need to drink the same amount each day?' },
    truth: {
      ar: 'احتياج السوائل يختلف بحسب العمر والصحة والنشاط والمناخ. والطعام والمشروبات المختلفة تساهم أيضًا في السوائل التي يحصل عليها الجسم.',
      en: 'Fluid needs vary with age, health, activity, and climate. Food and different drinks also contribute to the fluid your body gets.',
    },
    action: {
      ar: 'انتبه للعطش والحرارة والنشاط بدل إجبار نفسك على رقم ثابت. إذا طلب منك الطبيب تقييد السوائل، اتبع توجيهه.',
      en: 'Pay attention to thirst, heat, and activity instead of forcing a fixed number. If a clinician has asked you to limit fluids, follow that advice.',
    },
    source: 'Mayo Clinic',
    sourceUrl: 'https://www.mayoclinic.org/healthy-lifestyle/nutrition-and-healthy-eating/in-depth/water/art-20044256',
  },
  {
    id: 'sleep-and-eating',
    category: 'practice',
    title: { ar: 'النوم جزء من العناية بصحتك', en: 'Sleep is part of looking after your health' },
    question: { ar: 'هل النوم وحده ينقص الوزن؟', en: 'Does sleep alone cause weight loss?' },
    truth: {
      ar: 'النوم ليس وسيلة سحرية لحرق الدهون. لكن تجربة على بالغين لديهم زيادة في الوزن وجدت أن تحسين مدة النوم ساعدهم على تقليل ما تناولوه من سعرات؛ والنتيجة لا تعني أن النوم وحده علاج للوزن.',
      en: 'Sleep is not a magic way to burn fat. In one trial, adults with overweight who improved sleep duration reduced their calorie intake; this does not mean sleep alone treats weight.',
    },
    action: {
      ar: 'اهتم بروتين نوم مريح ومنتظم قدر المستطاع، واعتبره عادة داعمة للصحة إلى جانب الطعام والحركة.',
      en: 'Build a comfortable, regular sleep routine where possible and treat it as one supportive health habit alongside food and movement.',
    },
    source: 'National Institutes of Health',
    sourceUrl: 'https://www.nih.gov/news-events/nih-research-matters/getting-sufficient-sleep-reduces-calorie-intake',
  },
  {
    id: 'dietary-fats',
    category: 'myth',
    title: { ar: 'الدهون ليست نوعًا واحدًا', en: 'Dietary fats are not all the same' },
    question: { ar: 'هل الأفضل حذف كل الدهون من الوجبات؟', en: 'Is it better to remove all fat from meals?' },
    truth: {
      ar: 'الدهون جزء من الغذاء وتساعد الجسم على امتصاص بعض الفيتامينات. تختلف أنواعها؛ وغالبًا ما يكون اختيار الدهون غير المشبعة بدل الإكثار من المشبعة خيارًا أفضل للصحة.',
      en: 'Fat is part of the diet and helps the body absorb some vitamins. Types differ, and choosing unsaturated fats more often instead of relying heavily on saturated fats is generally the healthier direction.',
    },
    action: {
      ar: 'اختر مصادر مثل زيت الزيتون والمكسرات والبذور والأسماك، وقِس الكمية عند التسجيل بدل حذف الدهون تمامًا.',
      en: 'Choose sources such as olive oil, nuts, seeds, and fish, and measure the amount when logging instead of cutting out all fat.',
    },
    source: 'American Heart Association',
    sourceUrl: 'https://www.heart.org/en/healthy-living/healthy-eating/eat-smart/fats/dietary-fats',
  },
  {
    id: 'short-activity',
    category: 'practice',
    title: { ar: 'الحركة القصيرة تُحسب', en: 'Short bouts of movement count' },
    question: { ar: 'هل لازم أتمرن فترة طويلة حتى تكون الحركة مفيدة؟', en: 'Do I need a long workout for movement to be useful?' },
    truth: {
      ar: 'النشاط الهوائي يمكن جمعه على فترات، وأي مقدار من الحركة أفضل من انعدامها. البداية المناسبة تختلف حسب قدرتك وحالتك الصحية.',
      en: 'Aerobic activity can be accumulated in shorter periods, and some movement is better than none. A suitable starting point depends on your ability and health.',
    },
    action: {
      ar: 'جرّب مشيًا قصيرًا أو فواصل حركة خلال يومك، ثم زدها تدريجيًا إذا كان ذلك مريحًا وآمنًا لك.',
      en: 'Try a short walk or movement breaks during your day, then build up gradually if that feels comfortable and safe for you.',
    },
    source: 'Centers for Disease Control and Prevention',
    sourceUrl: 'https://www.cdc.gov/physical-activity-basics/adding-adults/',
  },
  {
    id: 'small-habits',
    category: 'practice',
    title: { ar: 'ابدأ بعادة واحدة قابلة للاستمرار', en: 'Start with one habit you can sustain' },
    question: { ar: 'هل يجب أن أغيّر أكلي كله من أول يوم؟', en: 'Do I need to change everything I eat on day one?' },
    truth: {
      ar: 'التغييرات الدائمة تحتاج وقتًا، والخطة التي تناسب جدولك وتفضيلاتك أسهل في الاستمرار من تغييرات كثيرة يصعب الحفاظ عليها.',
      en: 'Lasting changes take time. A plan that fits your schedule and preferences is easier to maintain than many changes that are hard to keep up.',
    },
    action: {
      ar: 'اختر خطوة محددة وصغيرة هذا الأسبوع، مثل إضافة خضار لوجبة أو تسجيل وجبة واحدة يوميًا، ثم قيّم ما يناسبك.',
      en: 'Choose one specific, small step this week, such as adding vegetables to one meal or logging one meal a day, then see what works for you.',
    },
    source: 'National Institute of Diabetes and Digestive and Kidney Diseases',
    sourceUrl: 'https://www.niddk.nih.gov/health-information/diet-nutrition/changing-habits-better-health',
  },
];

export function getDailyNutritionTip(date = new Date()): NutritionTip {
  const dayOfYear = Math.floor(
    (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(date.getFullYear(), 0, 0)) /
      86_400_000,
  );
  return NUTRITION_TIPS[(dayOfYear - 1) % NUTRITION_TIPS.length];
}
