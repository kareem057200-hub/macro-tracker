// Bilingual app guide. Every task links to a route that exists in app/.
export type L = { ar: string; en: string };
export type GuideTask = { id: string; icon: string; title: L; summary: L; steps: L[]; href?: string; keywords: string };
export type GuideGroup = { id: string; title: L; tasks: GuideTask[] };

export const GUIDE: GuideGroup[] = [
  {
    id: 'food', title: { ar: 'تسجيل الأكل', en: 'Logging food' },
    tasks: [
      {
        id: 'scan', icon: 'camera', href: '/scan', keywords: 'barcode photo camera باركود صورة كاميرا',
        title: { ar: 'صوّر وجبة أو امسح باركود', en: 'Photograph a meal or scan a barcode' },
        summary: { ar: 'أسرع طريقة لتقدير الماكروز من صورة أو منتج معبأ.', en: 'The fastest way to estimate macros from a photo or packaged product.' },
        steps: [
          { ar: 'افتح شاشة المسح واسمح بالكاميرا عند الطلب فقط.', en: 'Open the scanner and allow the camera only when asked.' },
          { ar: 'وجّه الكاميرا للباركود أو التقط صورة واضحة للطبق.', en: 'Point at the barcode, or take a clear photo of the plate.' },
          { ar: 'راجع الكمية والماكروز وعدّلها قبل الحفظ؛ التقدير ليس قياسًا دقيقًا.', en: 'Review and adjust the amount before saving; estimates are not exact measurements.' },
        ],
      },
      {
        id: 'manual', icon: 'edit-3', href: '/manual-food', keywords: 'manual describe voice يدوي وصف صوت',
        title: { ar: 'اكتب أو قل وصف وجبتك', en: 'Type or say what you ate' },
        summary: { ar: 'صف الوجبة بكلماتك أو بالصوت ونحوّلها لعناصر قابلة للتعديل.', en: 'Describe a meal in words or by voice and get editable items.' },
        steps: [
          { ar: 'اكتب الوصف، أو اضغط الميكروفون وتكلم ثم أوقف التسجيل.', en: 'Type a description, or tap the microphone, speak, then stop.' },
          { ar: 'راجع كل عنصر وكميته، واحذف ما لا يخصك.', en: 'Check each item and its amount, and remove anything wrong.' },
          { ar: 'اختر الوجبة (فطور، غداء…) واحفظ.', en: 'Pick the meal (breakfast, lunch…) and save.' },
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
          { ar: 'أكّد اليوم والوجبة التي تُضاف إليها.', en: 'Confirm the day and meal slot to add it to.' },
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
        summary: { ar: 'أعد حساب السعرات والماكروز من وزنك ونشاطك.', en: 'Recalculate calories and macros from your weight and activity.' },
        steps: [
          { ar: 'حدّث وزنك وطولك ومستوى نشاطك وهدفك.', en: 'Update your weight, height, activity level and goal.' },
          { ar: 'راجع الأرقام المقترحة ثم احفظ.', en: 'Review the suggested numbers, then save.' },
        ],
      },
      {
        id: 'suggest', icon: 'coffee', href: '/meal-suggestions', keywords: 'suggestions ideas meal اقتراحات وجبات',
        title: { ar: 'اقتراحات وجبات تناسب الباقي', en: 'Meal ideas that fit what is left' },
        summary: { ar: 'أفكار مبنية على ما تبقى من ماكروز يومك.', en: 'Ideas based on the macros left in your day.' },
        steps: [{ ar: 'افتح الاقتراحات واختر فكرة، ثم سجّلها إذا أكلتها.', en: 'Open suggestions, pick an idea, and log it once you eat it.' }],
      },
      {
        id: 'recipes', icon: 'book-open', href: '/recipes', keywords: 'recipes cook وصفات طبخ',
        title: { ar: 'وصفاتك', en: 'Your recipes' },
        summary: { ar: 'احفظ وصفة مرة واحدة وسجّل حصتك منها لاحقًا.', en: 'Save a recipe once and log your portion later.' },
        steps: [
          { ar: 'أضف المكونات وعدد الحصص.', en: 'Add ingredients and the number of servings.' },
          { ar: 'سجّل حصة من الوصفة متى أكلتها.', en: 'Log a serving whenever you eat it.' },
        ],
      },
      {
        id: 'history', icon: 'calendar', href: '/history', keywords: 'history past days سجل أيام',
        title: { ar: 'راجع الأيام السابقة', en: 'Review past days' },
        summary: { ar: 'السجل يعرض مجموع كل يوم مقارنة بهدفك.', en: 'History shows each day’s totals against your goal.' },
        steps: [{ ar: 'افتح السجل واضغط أي يوم لعرضه في شاشة اليوم.', en: 'Open History and tap any day to view it on Today.' }],
      },
    ],
  },
  {
    id: 'training', title: { ar: 'التمارين', en: 'Training' },
    tasks: [
      {
        id: 'workouts', icon: 'activity', href: '/workouts', keywords: 'workout plan exercise تمرين جدول',
        title: { ar: 'جداول التمارين ومكتبة الشرح', en: 'Workout plans and exercise library' },
        summary: { ar: 'ابنِ جدولك، وافتح شرح أي تمرين بالفيديو أو الصوت أو النص.', en: 'Build your plan and open any exercise guide as video, audio or text.' },
        steps: [
          { ar: 'افتح التمارين ثم مكتبة التمارين، وفلتر حسب العضلة أو الأداة.', en: 'Open Workouts, then the library, and filter by muscle or equipment.' },
          { ar: 'اضغط زر المعلومات لترى الخطوات والأخطاء الشائعة وضبط المقعد.', en: 'Tap the info button for steps, common mistakes and seat setup.' },
          { ar: 'احفظ رقم مقعد جهازك في ملاحظتك الشخصية.', en: 'Save your own machine seat number as a personal note.' },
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
        id: 'body', icon: 'trending-down', href: '/body-progress', keywords: 'weight measurements progress وزن قياسات تقدم',
        title: { ar: 'تقدّم الجسم والقياسات', en: 'Body progress and measurements' },
        summary: { ar: 'سجّل وزنك وقياساتك وتابع الاتجاه.', en: 'Record weight and measurements and follow the trend.' },
        steps: [{ ar: 'اقرأ دليل القياس لتقيس بنفس الطريقة كل مرة.', en: 'Read the measuring guide so you measure the same way each time.' }],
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
        steps: [{ ar: 'من ملفك الشخصي اختر تسجيل الدخول أو إنشاء حساب.', en: 'From Profile, choose Sign in or Create account.' }],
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
