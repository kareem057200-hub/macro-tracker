// Bilingual app guide. Every task links to a route that exists in app/.
export type L = { ar: string; en: string };
export type GuideTask = { id: string; icon: string; title: L; summary: L; steps: L[]; href?: string; keywords: string };
export type GuideGroup = { id: string; title: L; tasks: GuideTask[] };

export const GUIDE: GuideGroup[] = [
  {
    id: 'food', title: { ar: 'تسجيل الأكل', en: 'Logging food' },
    tasks: [
      {
        id: 'scan', icon: 'camera', href: '/scan', keywords: 'barcode photo camera تصوير وجبة كمية ملاحظة باركود صورة كاميرا',
        title: { ar: 'صوّر وجبة أو امسح باركود', en: 'Photograph a meal or scan a barcode' },
        summary: { ar: 'قدّر الطبق من الصورة، وأضف ملاحظة اختيارية تساعد على تحديد الطعام والكمية.', en: 'Estimate a plate from a photo, with an optional note about the foods and portion.' },
        steps: [
          { ar: 'افتح شاشة المسح واسمح بالكاميرا عند الطلب فقط.', en: 'Open the scanner and allow the camera only when asked.' },
          { ar: 'وجّه الكاميرا للباركود أو التقط صورة واضحة للطبق، ويمكنك كتابة وصف أو كمية تقريبية.', en: 'Scan the barcode or take a clear plate photo; you can add a description or approximate amount.' },
          { ar: 'راجع الأصناف والكمية والسعرات والماكروز وعدّلها قبل الإضافة؛ التقدير من الصورة تقريبي.', en: 'Review foods, portions, calories and macros, and edit them before adding; photo estimates are approximate.' },
        ],
      },
      {
        id: 'manual', icon: 'edit-3', href: '/manual-food', keywords: 'manual describe voice يدوي وصف صوت',
        title: { ar: 'اكتب أو قل وصف وجبتك', en: 'Type or say what you ate' },
        summary: { ar: 'اكتب أو سجّل الطعام بالصوت؛ لا يلزم إدخال الغرامات دائمًا.', en: 'Type or dictate your food; grams are not always required.' },
        steps: [
          { ar: 'اكتب أسماء مألوفة وكميتها مثل «بيضة مسلوقة» أو «كوب عصير»، أو استخدم الميكروفون.', en: 'Enter familiar portions like “one boiled egg” or “a cup of juice”, or use the microphone.' },
          { ar: 'راجع العناصر والقيم المقدّرة، وأكمل التفاصيل إذا ظهر تنبيه أو كانت الكمية غير واضحة.', en: 'Review estimated items and values, and add details if prompted or the amount is unclear.' },
          { ar: 'اختر الوجبة ثم احفظها في اليوم المحدد.', en: 'Choose a meal, then save it to the selected day.' },
        ],
      },
      {
        id: 'edit-nutrition', icon: 'sliders', href: '/', keywords: 'edit calories macros grams oil تعديل سعرات ماكروز جرام زيت',
        title: { ar: 'عدّل كمية الوجبة وقيمها', en: 'Edit a meal’s amount and nutrition' },
        summary: { ar: 'صحّح الكمية أو السعرات والماكروز بعد تسجيل الطعام.', en: 'Correct the portion, calories or macros after logging food.' },
        steps: [
          { ar: 'من شاشة اليوم افتح الوجبة واضغط رمز القلم بجانب الصنف.', en: 'On Today, open a meal and tap the pencil beside an item.' },
          { ar: 'عدّل الغرامات والسعرات والبروتين والكربوهيدرات والدهون، مثلًا إذا أضفت زيتًا.', en: 'Edit grams, calories, protein, carbs and fat—for example, if you added oil.' },
          { ar: 'احفظ التعديل لتُحدّث مجاميع اليوم.', en: 'Save to update the day’s totals.' },
        ],
      },
      {
        id: 'nutrient-pages', icon: 'move', href: '/', keywords: 'fiber sugar sodium potassium swipe nutrients ألياف سكر صوديوم بوتاسيوم سحب مؤشرات',
        title: { ar: 'تنقّل بين مؤشرات التغذية', en: 'Swipe between nutrition metrics' },
        summary: { ar: 'اعرض البروتين والكارب والدهون، ثم الألياف والسكر والصوديوم والبوتاسيوم.', en: 'View protein, carbs and fat, then fiber, sugar, sodium and potassium.' },
        steps: [
          { ar: 'في شاشة اليوم اسحب بطاقة التغذية أفقيًا أو اضغط مؤشر الصفحة.', en: 'On Today, swipe the nutrition card horizontally or tap its page indicator.' },
          { ar: 'بدّل بين الماكروز والعناصر الإضافية لمراجعة المستهلك والهدف.', en: 'Switch between macros and additional nutrients to review intake and goals.' },
        ],
      },
      {
        id: 'quick', icon: 'zap', href: '/quick-food', keywords: 'quick calories fast سريع سعرات',
        title: { ar: 'إضافة سريعة بالأرقام', en: 'Quick add by numbers' },
        summary: { ar: 'إذا تعرف السعرات والماكروز، أدخلها مباشرة.', en: 'If you already know calories and macros, enter them directly.' },
        steps: [
          { ar: 'أدخل الاسم والسعرات، والبروتين والكارب والدهون إن عرفتها.', en: 'Enter a name and calories, plus protein, carbs and fat if known.' },
          { ar: 'احفظ لتظهر فورًا في يومك.', en: 'Save and it appears in your day immediately.' },
        ],
      },
      {
        id: 'products', icon: 'search', href: '/search', keywords: 'products search food منتجات بحث',
        title: { ar: 'ابحث في المنتجات', en: 'Search the food catalogue' },
        summary: { ar: 'منتجات ووجبات شائعة بقيمها الغذائية.', en: 'Common products and dishes with their nutrition values.' },
        steps: [
          { ar: 'افتح تبويب المنتجات واكتب اسم المنتج.', en: 'Open the Foods tab and type a product name.' },
          { ar: 'اضغط النتيجة لترى التفاصيل وتضيفها بالكمية المناسبة.', en: 'Tap a result to see details and add it with the right amount.' },
        ],
      },
      {
        id: 'repeat', icon: 'repeat', href: '/repeat-meal', keywords: 'repeat copy yesterday تكرار نسخ أمس',
        title: { ar: 'كرّر وجبة سابقة', en: 'Repeat an earlier meal' },
        summary: { ar: 'انسخ وجبة أكلتها من قبل بدل تسجيلها من جديد.', en: 'Copy a meal you logged before instead of re-entering it.' },
        steps: [
          { ar: 'اختر الوجبة من القائمة.', en: 'Choose the meal from the list.' },
          { ar: 'اختر التاريخ والوجبة؛ يمكنك تحديد يوم قادم أو اليوم الحالي.', en: 'Choose the date and meal slot; you can select a future day or today.' },
        ],
      },
      {
        id: 'water', icon: 'droplet', href: '/', keywords: 'water hydration ماء شرب',
        title: { ar: 'سجّل الماء', en: 'Log water' },
        summary: { ar: 'من شاشة اليوم، اضغط أزرار الماء لإضافة الكمية.', en: 'On the Today screen, tap the water buttons to add an amount.' },
        steps: [
          { ar: 'افتح اليوم وانزل لبطاقة الماء.', en: 'Open Today and scroll to the water card.' },
          { ar: 'اختر اليوم المطلوب ثم اضغط كمية الماء لتسجيلها، ويمكنك التسجيل للأيام القادمة أيضًا.', en: 'Select the day, then tap an amount to log water. You can also log future days.' },
        ],
      },
    ],
  },
  {
    id: 'plan', title: { ar: 'الأهداف والتخطيط', en: 'Goals and planning' },
    tasks: [
      {
        id: 'goals', icon: 'target', href: '/profile-setup', keywords: 'goals calories protein weight أهداف بروتين وزن',
        title: { ar: 'عدّل أهدافك اليومية', en: 'Adjust your daily goals' },
        summary: { ar: 'احصل على تقدير من العمر والطول والوزن والنشاط والهدف، وتتغير السعرات مع الماكروز.', en: 'Estimate targets from age, height, weight, activity and goal; calories follow your macros.' },
        steps: [
          { ar: 'أدخل بياناتك واختر مستوى النشاط والهدف للحصول على تقدير إرشادي.', en: 'Enter your details and choose activity and goal for a guidance estimate.' },
          { ar: 'عدّل البروتين والكربوهيدرات والدهون؛ تُحسب السعرات تلقائيًا من الماكروز.', en: 'Adjust protein, carbs and fat; calories are calculated automatically from the macros.' },
          { ar: 'راجع الأهداف واحفظها؛ التقدير ليس تشخيصًا أو خطة طبية.', en: 'Review and save your targets; the estimate is not a diagnosis or medical plan.' },
        ],
      },
      {
        id: 'suggest', icon: 'coffee', href: '/meal-suggestions', keywords: 'suggestions ideas meal اقتراحات وجبات',
        title: { ar: 'اقتراحات وجبات تناسب الباقي', en: 'Meal ideas that fit what is left' },
        summary: { ar: 'اقتراحات حسابية وذكاء اصطناعي تراعي أهدافك المتبقية والأطعمة المحفوظة.', en: 'Calculated and AI suggestions use your remaining targets and saved foods.' },
        steps: [
          { ar: 'افتح الاقتراحات لمراجعة أفكار مناسبة لما تبقى من السعرات والماكروز.', en: 'Open suggestions to see ideas that fit your remaining calories and macros.' },
          { ar: 'تبدأ الاقتراحات الذكية بعد تفعيلك لها، وتستخدم المعلومات اللازمة لهذه الجلسة فقط.', en: 'Smart suggestions start after you enable them and use only the information needed for that session.' },
          { ar: 'راجع الأصناف والقيم قبل الإضافة؛ القيم مبنية على بيانات الأطعمة المحفوظة وقد تكون تقديرية.', en: 'Review foods and values before adding; they use your saved food data and may be estimates.' },
        ],
      },
      {
        id: 'recipes', icon: 'book-open', href: '/recipes', keywords: 'recipes cook وصفات طبخ',
        title: { ar: 'وصفاتك', en: 'Your recipes' },
        summary: { ar: 'احسب الوصفة من مكوناتها وعدد الحصص، ثم سجّل حصتك لاحقًا.', en: 'Calculate a recipe from ingredients and servings, then log your portion later.' },
        steps: [
          { ar: 'أضف المكونات وكمياتها، ثم أدخل الوزن النهائي أو عدد الحصص.', en: 'Add ingredients and amounts, then enter the finished weight or serving count.' },
          { ar: 'راجع القيم لكل حصة، ثم سجّل الكمية التي أكلتها.', en: 'Review nutrition per serving, then log the amount you ate.' },
        ],
      },
      {
        id: 'share-recipes', icon: 'share-2', href: '/recipes', keywords: 'recipe collection share code K1 مشاركة وصفات رمز مجموعة',
        title: { ar: 'شارك وصفاتك برمز', en: 'Share recipes with a code' },
        summary: { ar: 'انشر مجموعة وصفات برمز مثل K1 أو ابحث عن مجموعة وانسخ وصفاتها.', en: 'Publish a recipe collection with a code like K1, or find and copy one.' },
        steps: [
          { ar: 'من الوصفات افتح مجموعات الوصفات بالرمز واكتب الرمز للبحث.', en: 'In Recipes, open code collections and enter a code to search.' },
          { ar: 'لنشر وصفاتك، سجّل الدخول واختر رمزًا وراجع محتوى المجموعة قبل تأكيد النشر.', en: 'To publish, sign in, choose a code and review the collection before confirming.' },
          { ar: 'الرموز عامة وليست كلمات مرور؛ من يعرف الرمز يستطيع رؤية المجموعة المنشورة.', en: 'Codes are public, not passwords; anyone who knows the code can view the published collection.' },
        ],
      },
      {
        id: 'history', icon: 'calendar', href: '/history', keywords: 'history past days سجل أيام',
        title: { ar: 'راجع الأيام السابقة', en: 'Review past days' },
        summary: { ar: 'السجل يعرض مجموع كل يوم مقارنة بهدفك.', en: 'History shows each day’s totals against your goal.' },
        steps: [{ ar: 'افتح السجل واضغط أي يوم لعرضه في شاشة اليوم.', en: 'Open History and tap any day to view it on Today.' }],
      },
      {
        id: 'macro-chart', icon: 'pie-chart', href: '/history', keywords: 'macro distribution average chart pie ماكروز توزيع متوسط مخطط',
        title: { ar: 'شاهد توزيع الماكروز ومتوسطها', en: 'View macro distribution and averages' },
        summary: { ar: 'اختر 7 أو 10 أو 14 أو 30 يومًا، أو حدّد تاريخ بداية ونهاية لرؤية توزيع الماكروز ومتوسطها.', en: 'Choose 7, 10, 14 or 30 days, or enter a start and end date to view macro distribution and averages.' },
        steps: [
          { ar: 'افتح السجل وانزل إلى بطاقة توزيع العناصر الغذائية.', en: 'Open History and scroll to Nutrition Distribution.' },
          { ar: 'اختر المدة من الأزرار أو أدخل تاريخي البداية والنهاية؛ المتوسط يحسب الأيام المسجلة فقط.', en: 'Choose a preset or enter start and end dates; averages use logged days only.' },
        ],
      },
    ],
  },
  {
    id: 'training', title: { ar: 'التمارين', en: 'Training' },
    tasks: [
      {
        id: 'workouts', icon: 'activity', href: '/workouts', keywords: 'workout plan exercise تمرين جدول',
        title: { ar: 'جداول التمارين ومكتبة الشرح', en: 'Workout plans and exercise library' },
        summary: { ar: 'ابنِ جدولك وافتح شرح التمرين برسوم متحركة وصوت أو تعليمات مكتوبة.', en: 'Build a plan and open animated, spoken or written exercise guidance.' },
        steps: [
          { ar: 'افتح التمارين ثم مكتبة التمارين، وفلتر حسب العضلة أو الأداة.', en: 'Open Workouts, then the library, and filter by muscle or equipment.' },
          { ar: 'افتح دليل التمرين للاطلاع على العضلات المستهدفة والتجهيز والخطوات والأخطاء الشائعة.', en: 'Open an exercise guide for target muscles, setup, steps and common mistakes.' },
          { ar: 'احفظ رقم مقعد جهازك في ملاحظتك الشخصية.', en: 'Save your own machine seat number as a personal note.' },
          { ar: 'الرسوم والصوت للتوضيح، وليسا تصويرًا لمدرب؛ اطلب مساعدة مدرب لضبط الجهاز عند الحاجة.', en: 'Animations and audio are illustrations, not coach footage; ask a coach for machine setup if needed.' },
        ],
      },
      {
        id: 'workout-plan-ai', icon: 'calendar', href: '/workouts', keywords: 'AI workout plan days schedule أسبوع جدول ذكاء اصطناعي أيام تدريب',
        title: { ar: 'أنشئ جدولًا أسبوعيًا بالذكاء الاصطناعي', en: 'Build a weekly plan with AI' },
        summary: { ar: 'اقترح خطة من يوم إلى 6 أيام حسب وقتك وهدفك ومستواك والأجهزة المتاحة.', en: 'Generate a 1–6 day plan based on your time, goal, level and equipment.' },
        steps: [
          { ar: 'من التمارين افتح «خطط أسبوعك بالذكاء الاصطناعي».', en: 'In Workouts, open “Plan your week with AI”.' },
          { ar: 'حدّد أيام الأسبوع ومدة الجلسة والهدف والمستوى والأجهزة، أو اكتب طلبك.', en: 'Set training days, session length, goal, level and equipment, or write a request.' },
          { ar: 'راجع الاقتراح وعدّله ثم أكّد حفظه؛ لا يتغير جدولك القديم تلقائيًا.', en: 'Review and edit the proposal, then confirm saving; existing plans are not changed automatically.' },
          { ar: 'إنشاء الجدول بالذكاء الاصطناعي يتطلب تسجيل الدخول واشتراكًا فعّالًا.', en: 'AI plan generation requires sign-in and an active subscription.' },
        ],
      },
      {
        id: 'exercise-assistant', icon: 'camera', href: '/workouts', keywords: 'AI exercise assistant photo machine text جهاز تمرين مساعد صورة',
        title: { ar: 'اسأل مساعد التمارين عن جهاز', en: 'Ask the exercise assistant about equipment' },
        summary: { ar: 'صوّر الجهاز أو اكتب اسم التمرين لتظهر خطوات الأداء والاستهداف والأخطاء الشائعة.', en: 'Photograph equipment or enter an exercise name for setup, target muscles and common mistakes.' },
        steps: [
          { ar: 'من صفحة التمارين افتح «محتار في جهاز؟ اسأل المساعد».', en: 'On Workouts, open “Not sure about a machine? Ask the assistant”.' },
          { ar: 'اكتب اسم التمرين أو أرسل صورة ثابتة واضحة بموافقتك، ثم راجع الشرح.', en: 'Enter an exercise name or submit a clear still photo with your consent, then review the guidance.' },
          { ar: 'الصورة الثابتة لا تقيّم حركة كاملة؛ المساعد متاح للمشتركين المسجلين فقط.', en: 'A still photo does not assess a full movement; the assistant is for signed-in subscribers.' },
        ],
      },
      {
        id: 'session', icon: 'play-circle', href: '/workouts', keywords: 'session sets reps log جلسة مجموعات تكرارات',
        title: { ar: 'سجّل جلسة تمرين', en: 'Log a workout session' },
        summary: { ar: 'ابدأ يومًا من جدولك وسجّل الأوزان والتكرارات لكل مجموعة.', en: 'Start a day from your plan and log weight and reps per set.' },
        steps: [
          { ar: 'من التمارين اختر اليوم واضغط ابدأ.', en: 'In Workouts, choose the day and tap Start.' },
          { ar: 'سجّل كل مجموعة؛ في تمارين الثبات تُسجّل الثواني بدل التكرارات.', en: 'Log each set; for holds, seconds replace reps.' },
        ],
      },
      {
        id: 'session-comparison', icon: 'bar-chart-2', href: '/workouts', keywords: 'compare workout sessions progress compare sets مقارنة جلسات تمرين تقدم',
        title: { ar: 'قارن جلسات التمرين', en: 'Compare workout sessions' },
        summary: { ar: 'قارن أوزان وعدات آخر محاولتين، ثم راجع أعلى وزن والعدات لكل تمرين خلال أسبوعين.', en: 'Compare your last two attempts, then review each exercise’s top weight and reps across two weeks.' },
        steps: [
          { ar: 'سجّل الجلسة واحفظها حتى تظهر في سجل الجدول.', en: 'Finish and save a session so it appears in the plan history.' },
          { ar: 'افتح مقارنة الأداء أسبوعيًا للتنقل بين فترات الأسبوعين، أو راجع آخر محاولتين أثناء الجلسة.', en: 'Use Weekly Performance to browse two-week periods, or review the last two attempts during a session.' },
          { ar: 'تُقارن المجموعات المسجلة؛ لا تظهر مقارنة إذا لم يوجد سجل سابق.', en: 'Logged sets are compared; no comparison appears without an earlier session.' },
        ],
      },
      {
        id: 'body', icon: 'trending-down', href: '/body-progress', keywords: 'weight measurements progress وزن قياسات تقدم',
        title: { ar: 'تقدّم الجسم والقياسات', en: 'Body progress and measurements' },
        summary: { ar: 'سجّل الوزن والقياسات والصور لمتابعة التغير بمرور الوقت.', en: 'Record weight, measurements and photos to follow changes over time.' },
        steps: [
          { ar: 'سجّل الوزن والقياسات في صفحة التقدم، واستخدم دليل القياس لتكرار الطريقة نفسها.', en: 'Log weight and measurements on Progress; use its guide to measure consistently.' },
          { ar: 'يمكنك مقارنة صورتين محفوظتين على جهازك؛ لا تُرسل الصور للتحليل إلا بعد موافقتك.', en: 'You can compare two photos saved on your device; they are sent for analysis only with your consent.' },
        ],
      },
      {
        id: 'steps', icon: 'activity', href: '/profile', keywords: 'steps pedometer iPhone motion عداد خطوات ايفون حركة',
        title: { ar: 'تابع خطواتك اليومية', en: 'Track daily steps' },
        summary: { ar: 'اقرأ خطوات اليوم من iPhone أو Health Connect على Android وحدّد هدفك.', en: 'Read today’s steps from iPhone or Health Connect on Android, and set your goal.' },
        steps: [
          { ar: 'افتح الملف الشخصي وفعّل قراءة الخطوات؛ على Android وافق على إذن Health Connect.', en: 'Open Profile and enable step access; on Android, grant Health Connect permission.' },
          { ar: 'تُقرأ خطوات iPhone من مستشعر الحركة، وخطوات Android من Health Connect على الجهاز.', en: 'iPhone steps come from its motion sensor; Android steps come from Health Connect on the device.' },
          { ar: 'تبقى بيانات الخطوات على جهازك ولا تُرفع إلى حساب ماكروز.', en: 'Step data stays on your device and is not uploaded to your Macros account.' },
        ],
      },
      {
        id: 'coach', icon: 'message-circle', href: '/coach', keywords: 'coach ask advice مستشار سؤال',
        title: { ar: 'اسأل المستشار', en: 'Ask the coach' },
        summary: { ar: 'أسئلة عامة عن التغذية والتمرين؛ ليس بديلًا عن طبيب.', en: 'General nutrition and training questions; not a substitute for a doctor.' },
        steps: [{ ar: 'اكتب سؤالك بوضوح واذكر هدفك.', en: 'Write your question clearly and mention your goal.' }],
      },
    ],
  },
  {
    id: 'account', title: { ar: 'الحساب والاشتراك', en: 'Account and plan' },
    tasks: [
      {
        id: 'account', icon: 'user', href: '/profile', keywords: 'account sign in sync حساب دخول مزامنة',
        title: { ar: 'الحساب والمزامنة', en: 'Account and sync' },
        summary: { ar: 'سجّل الدخول لحفظ بياناتك على حسابك واستعادتها في جهاز آخر.', en: 'Sign in to keep your data on your account and restore it on another device.' },
        steps: [
          { ar: 'من ملفك الشخصي اختر تسجيل الدخول أو إنشاء حساب.', en: 'From Profile, choose Sign in or Create account.' },
          { ar: 'عند إنشاء حساب بالبريد بعد إدخال ملفك الصحي، تُربط بيانات العمر والوزن والأهداف بالحساب بدل إدخالها مرة ثانية.', en: 'When you sign up with email after entering your health profile, age, weight and goals are linked instead of being entered again.' },
          { ar: 'سجل الطعام لا يُنقل من جهاز الزائر تلقائيًا؛ اختر استيراده إذا ظهر لك خيار ذلك.', en: 'Guest food history is not imported automatically; choose to import it if prompted.' },
        ],
      },
      {
        id: 'themes', icon: 'droplet', href: '/profile', keywords: 'theme dark light colors accent appearance ثيم مظهر داكن فاتح ألوان',
        title: { ar: 'خصّص المظهر والألوان', en: 'Customize appearance and colors' },
        summary: { ar: 'اختر الثيم والألوان والوضع الفاتح أو الداكن أو اتباع الجهاز.', en: 'Choose a theme, accent colors and light, dark or device-based mode.' },
        steps: [
          { ar: 'افتح الملف الشخصي وانزل إلى قسم مظهر التطبيق.', en: 'Open Profile and scroll to App appearance.' },
          { ar: 'اختر الثيم النباتي أو الكحلي والسماوي، ثم الوضع والألوان؛ التغيير يخص هذا الجهاز ولا يمس بياناتك.', en: 'Choose the botanical or navy-and-sky theme, then the mode and colors; this changes appearance on this device, not your data.' },
        ],
      },
      {
        id: 'reminders', icon: 'bell', href: '/reminders', keywords: 'reminder water supplements creatine notifications تذكير ماء مكملات كرياتين إشعارات',
        title: { ar: 'أنشئ تذكيرًا للماء أو المكملات', en: 'Set a water or supplement reminder' },
        summary: { ar: 'اختر رسالة ووقتًا وتكرارًا يوميًا أو بفاصل ساعات.', en: 'Choose a message, time and daily or hourly schedule.' },
        steps: [
          { ar: 'من الملف الشخصي افتح إدارة التذكيرات.', en: 'From Profile, open Manage reminders.' },
          { ar: 'اختر قالبًا أو اكتب رسالتك، ثم حدّد الوقت أو فاصل الساعات.', en: 'Choose a template or write a message, then set a time or hourly interval.' },
          { ar: 'اسمح بالإشعارات عند الطلب. التذكيرات محفوظة على هذا الجهاز ويمكن تعديلها أو إيقافها أو حذفها.', en: 'Allow notifications when asked. Reminders stay on this device and can be edited, paused or deleted.' },
        ],
      },
      {
        id: 'sub', icon: 'star', href: '/subscription', keywords: 'subscription premium plan اشتراك',
        title: { ar: 'الاشتراك', en: 'Subscription' },
        summary: { ar: 'اعرف ما يشمله الاشتراك وحالة اشتراكك الحالية.', en: 'See what the plan includes and your current status.' },
        steps: [{ ar: 'افتح صفحة الاشتراك لعرض الخطط والحالة.', en: 'Open the subscription page to see plans and status.' }],
      },
      {
        id: 'lang', icon: 'globe', keywords: 'language arabic english لغة عربي انجليزي',
        title: { ar: 'تغيير اللغة', en: 'Change language' },
        summary: { ar: 'زر EN / ع أعلى الشاشة يبدّل التطبيق كاملًا فورًا.', en: 'The EN / ع button at the top switches the app instantly.' },
        steps: [{ ar: 'اضغط الزر؛ لا تُفقد أي بيانات ولا يُعاد تشغيل التطبيق.', en: 'Tap it; no data is lost and the app does not restart.' }],
      },
      {
        id: 'updates', icon: 'download-cloud', keywords: 'cloud update OTA تحديث سحابي تحديثات',
        title: { ar: 'التحديثات السحابية', en: 'Cloud updates' },
        summary: { ar: 'تظهر التحديثات المتوافقة لتنزّلها وتثبتها بموافقتك.', en: 'Compatible updates are offered for download and installation with your approval.' },
        steps: [
          { ar: 'يفحص التطبيق التحديثات بعد فتحه وعلى فترات في نسخ المتجر المدعومة؛ لا تعمل هذه الميزة في Expo Go أو معاينة الويب.', en: 'Supported store builds check after launch and periodically; this does not run in Expo Go or the web preview.' },
          { ar: 'إذا توفر تحديث، اضغط تنزيل ثم وافق على التثبيت وإعادة التشغيل. يمكنك التأجيل.', en: 'When an update is available, tap Download, then approve installation and restart. You can defer it.' },
          { ar: 'تحديثات JavaScript والملفات المتوافقة يمكن تقديمها سحابيًا؛ تغييرات الصلاحيات أو المكتبات الأصلية تحتاج إصدار متجر جديد.', en: 'Compatible JavaScript and asset changes can ship over the air; permission or native-library changes need a new store build.' },
        ],
      },
    ],
  },
];
