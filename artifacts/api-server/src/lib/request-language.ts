import type { Request, Response, Router } from 'express';

export type AppLanguage = 'ar' | 'en';
const LOCALIZED_JSON_RESPONSE = Symbol('localizedJsonResponse');
const API_TEXT: Record<string, string> = {
  'تحقق من الصورة وتفاصيل المنتج ثم حاول مرة أخرى.': 'Check the image and product details, then try again.',
  'وافق على إرسال البيانات للتحليل قبل المتابعة.': 'Consent to sending the information for analysis before continuing.',
  'أرفق صورة واضحة للملصق أو اكتب تفاصيل كافية عن الطعام.': 'Attach a clear label photo or provide enough food details.',
  'صيغة الصورة غير صالحة. اختر الصورة من جديد.': 'The image format is invalid. Choose the image again.',
  'طعام غير واضح': 'Unclear food',
  'لم يتضح نوع الطعام بما يكفي لاختيار مرجع ثابت. اذكر اسم الطعام أو مكوناته أو التقط صورة أوضح؛ لا تحتاج إلى كتابة السعرات.': 'The food could not be identified well enough to select a fixed reference. Name the food or its ingredients, or take a clearer photo. You do not need to enter the calories.',
  'وضح اسم الطعام أو مكوناته': 'Specify the food name or its ingredients.',
  'تعذر تقدير الوجبة الآن. حاول وصف المكونات أو أعد المحاولة.': 'The meal cannot be estimated right now. Describe its ingredients or try again.',
  'تعذر تحويل الصوت الآن. يمكنك كتابة الوصف أو المحاولة لاحقًا.': 'Audio transcription is unavailable right now. You can type the description or try again later.',
  'صيغة التسجيل غير مدعومة. سجّل الصوت من جديد أو اكتب الوصف.': 'This audio format is not supported. Record again or type the description.',
  'التسجيل فارغ أو طويل جدًا. سجّل وصفًا قصيرًا للوجبة.': 'The recording is empty or too long. Record a short food description.',
  'وافق على إرسال التسجيل، وسجّل وصف الوجبة من جديد.': 'Consent to sending the recording, then record the food description again.',
  'لم يتضح الكلام في التسجيل. حاول مجددًا أو اكتب الوصف.': 'The recording was unclear. Try again or type the description.',
  'لا توجد سعرات متبقية لإنشاء وصفة مناسبة.': 'No calories remain for a suitable recipe.',
  'لم أجد مرجعًا موثوقًا لكل مكوّن. جرّب أسماء مثل بيض أو طماطم أو شوفان.': 'I could not find a reliable reference for every ingredient. Try names such as eggs, tomatoes, or oats.',
  'لم أجد وصفة مناسبة ضمن المتبقي. جرّب مكوّنًا آخر أو أعد المحاولة.': 'I could not find a suitable recipe within your remaining targets. Try another ingredient or try again.',
  'تعذر إعداد الوصفة الآن. حاول مجددًا بعد قليل.': 'The recipe could not be prepared right now. Try again shortly.',
  'وافق على إرسال البيانات واختر أطعمة ذات قيم غذائية مكتملة.': 'Consent to sending the data and choose foods with complete nutrition values.',
  'لا توجد قيم متبقية لبناء اقتراح وجبة.': 'No remaining targets are available for a meal suggestion.',
  'تعذر إعداد اقتراح مناسب من الأطعمة المتاحة. أعد المحاولة لاحقًا.': 'A suitable suggestion could not be prepared from the available foods. Try again later.',
  'لا يوجد تطابق مرجعي مؤكد لهذا الوصف. اختر المنتج من المكتبة أو أرفق ملصق التغذية بدل توليد أرقام متغيرة.': 'No confirmed reference matches this description. Choose a product from the catalog or attach its nutrition label instead of generating variable numbers.',
  'اختر مصدرًا غذائيًا مطابقًا أو أرفق جدول التغذية': 'Choose a matching food source or attach the nutrition label.',
  'غير محدد': 'Unspecified',
  'غير محددة': 'Unspecified',
  'تعذر تجهيز تحليل موثوق الآن. حاول مرة أخرى.': 'A reliable analysis is unavailable right now. Try again.',
  'لم يتوفر مصدر موثوق لهذه القراءة. راجع الملصق وأعد المحاولة.': 'No reliable source was available for this reading. Check the label and try again.',
  'بعض القيم غير واضحة بما يكفي للحفظ؛ راجع الملصق وأكملها يدويًا.': 'Some values are not clear enough to save. Check the label and complete them manually.',
  'أكمل السعرات والبروتين والكربوهيدرات والدهون من الملصق': 'Enter the calories, protein, carbohydrates, and fat from the label.',
  'تحليل المنتج غير متاح الآن. حاول لاحقًا.': 'Product analysis is unavailable right now. Try again later.',
  'تعذر قراءة صور المقارنة أو القياسات.': 'The comparison images or measurements could not be read.',
  'تحليل الصور متاح للبالغين فقط وبعد الموافقة.': 'Image analysis is available to adults only and requires consent.',
  'صيغة الصور غير صالحة. اختر الصور من جديد.': 'The image format is invalid. Choose the images again.',
  'تعذر تجهيز المقارنة الآن. حاول مرة أخرى.': 'The comparison could not be prepared right now. Try again.',
  'تحليل المقارنة غير متاح الآن. حاول لاحقًا.': 'Comparison analysis is unavailable right now. Try again later.',
  'راجع السؤال والصورة ثم حاول مجددًا.': 'Check your question and image, then try again.',
  'تعذر تجهيز الشرح الآن. احتفظ بسؤالك وحاول مجددًا بعد قليل.': 'The explanation is unavailable right now. Keep your question and try again shortly.',
  'راجع عدد الأيام والوقت وتفضيلات الجدول.': 'Check the number of days, available time, and schedule preferences.',
  'اختر الأدوات المتاحة من القائمة.': 'Choose the available equipment from the list.',
  'الأدوات المختارة لا تكفي لبناء هذا الجدول.': 'The selected equipment is not sufficient to create this schedule.',
  'تعذر إعداد جدول صالح الآن. لم تتغير جداولك؛ حاول مجددًا.': 'A valid schedule could not be created. Your schedules were not changed; try again.',
  'اكتب سؤالًا صالحًا ثم حاول مرة أخرى.': 'Enter a valid question and try again.',
  'اختصر المحادثة قليلًا ثم حاول مرة أخرى.': 'Shorten the conversation a little, then try again.',
  'تعذر إكمال الرد. حاول مرة أخرى.': 'The response could not be completed. Try again.',
  'المستشار غير متاح الآن. حاول مرة أخرى.': 'The coach is unavailable right now. Try again.',
  'تعذر قراءة لقطة الكاميرا. حاول مرة أخرى.': 'The camera frame could not be read. Try again.',
  'حجم لقطة الكاميرا غير مناسب للتحليل.': 'The camera frame size is not suitable for analysis.',
  'تعذر تجهيز ملاحظة التكنيك الآن.': 'A technique note is unavailable right now.',
  'مدرب الكاميرا غير متاح الآن. حاول بعد قليل.': 'The camera coach is unavailable right now. Try again shortly.',
  'ابدأ المدرب المباشر ووافق على إرسال الصوت أولًا.': 'Start the live coach and consent to sending audio first.',
  'تعذر قراءة التسجيل الصوتي. حاول مرة أخرى.': 'The audio recording could not be read. Try again.',
  'مدة التسجيل أو حجمه غير مناسب. تحدث لثوانٍ قليلة ثم أعد المحاولة.': 'The recording duration or size is not suitable. Speak briefly and try again.',
  'تعذر تجهيز الرد الصوتي الآن.': 'The spoken reply is unavailable right now.',
  'المدرب الصوتي غير متاح الآن. حاول بعد قليل.': 'The voice coach is unavailable right now. Try again shortly.',
  'المراجع الغذائية ثابتة': 'Nutrition references are fixed',
  'وجبة متعددة المكونات': 'Meal with multiple ingredients',
  'تحقق من رمز القسيمة ومدتها وحد الاستخدام.': 'Check the coupon code, duration, and redemption limit.',
  'يجب أن يتكون رمز القسيمة المفعّل من 12 حرفًا على الأقل.': 'An enabled coupon code must contain at least 12 characters.',
  'أدخل رمزًا صالحًا، واجعل تاريخ انتهاء القسيمة في المستقبل.': 'Enter a valid code and set its expiration date in the future.',
  'تغيرت إعدادات القسيمة في جلسة أخرى. حدّث الصفحة قبل الحفظ.': 'Coupon settings changed in another session. Refresh before saving.',
  'سجّل الدخول أولًا لاستخدام القسيمة.': 'Sign in first to redeem a coupon.',
  'تعذر التحقق من حد محاولات القسائم. حاول بعد قليل.': 'Could not verify the coupon attempt limit. Try again shortly.',
  'محاولات كثيرة. انتظر قليلًا ثم حاول مجددًا.': 'Too many attempts. Wait a while and try again.',
  'اكتب رمز قسيمة صالحًا.': 'Enter a valid coupon code.',
  'القسيمة غير صالحة أو انتهت صلاحيتها.': 'The coupon is invalid or has expired.',
  'اكتمل عدد مرات استخدام هذه القسيمة.': 'This coupon has reached its redemption limit.',
  'استخدمت هذه القسيمة من قبل على هذا الحساب.': 'This coupon has already been used on this account.',
  'يجري التحقق من طلب القسيمة. حدّث حالة الاشتراك بعد قليل ولا تُدخل الرمز مرة أخرى.': 'Coupon redemption is being verified. Refresh subscription status shortly; do not enter the code again.',
  'تعذر تأكيد القسيمة من خدمة الاشتراك. يمكنك المحاولة لاحقًا.': 'The subscription service could not confirm the coupon. Try again later.',
  'تعذر تأكيد نتيجة القسيمة. انتظر قليلًا وحدّث حالة الاشتراك قبل إعادة المحاولة.': 'The coupon result could not be confirmed. Wait briefly, then refresh subscription status before retrying.',
  'يجب تسجيل الدخول لمزامنة المفضلة.': 'Sign in to sync favorites.',
  'بيانات المفضلة غير صالحة.': 'The favorites data is invalid.',
  'يجب تسجيل الدخول لمزامنة بياناتك.': 'Sign in to sync your data.',
  'حدّث التطبيق قبل المزامنة لحماية سجلاتك.': 'Update the app before syncing to protect your records.',
  'بيانات المزامنة غير صالحة.': 'The sync data is invalid.',
  'تغيرت نسخة الحساب؛ أعد جلبها قبل الحفظ.': 'The account version changed. Fetch the latest version before saving.',
  'حدد زيادة أو تقليلًا من ١ إلى ٣٦٥ يومًا مع سبب صالح.': 'Choose an increase or decrease of 1 to 365 days and provide a valid reason.',
  'تعذر التحقق من اشتراك المتجر. يمكن إضافة أيام داخل التطبيق فقط حتى يعود التحقق؛ لم يُحفظ أي تقليل.': 'The store subscription could not be verified. Only app access days can be added until verification returns; no reduction was saved.',
  'لا توجد أيام فعالة لتقليلها.': 'There are no active days to reduce.',
  'تغيّرت حالة الاشتراك منذ فتح النافذة. حدّث القائمة وافتح التعديل من جديد؛ لم تُحفظ أي أيام.': 'The subscription changed after you opened this dialog. Refresh the list and reopen the adjustment; no days were saved.',
  'لم يتم العثور على المستخدم.': 'The user could not be found.',
  'تعذر حفظ التعديل والتحقق من الاشتراك الآن. حدّث القائمة قبل إعادة المحاولة.': 'The adjustment could not be saved or the subscription verified. Refresh the list before retrying.',
  'خيارات البحث أو الصفحة غير صالحة.': 'The search or pagination options are invalid.',
  'تعذر تحميل دليل المستخدمين الآن. حاول مرة أخرى.': 'The user directory is unavailable right now. Try again.',
  'حدد مستخدمًا مسجلًا ومدة وسببًا صالحين للمنح.': 'Select a registered user and enter a valid access duration and reason.',
  'لم يتم العثور على هذا المستخدم المسجل.': 'This registered user could not be found.',
  'تعذر التحقق من المستخدم الآن. لم يُمنح الاشتراك.': 'The user could not be verified. No subscription access was granted.',
  'توجد منحة سابقة لم تُحسم نتيجتها. حدّث حالة العضو قبل إنشاء منحة أخرى.': 'A previous grant has an unresolved result. Refresh the member status before creating another grant.',
  'يوجد تعديل إداري لهذا العضو. استخدم تعديل الأيام أو ألغِ التعديل قبل المنح الترويجي.': 'This member has an administrative adjustment. Adjust the days or reset it before granting promotional access.',
  'تعذر التحقق من حالة الوصول. لم تُنشأ منحة.': 'Access status could not be verified. No grant was created.',
  'سجّل دخول المشرف للمتابعة.': 'Sign in as an administrator to continue.',
  'تعذر التحقق من جلسة الإدارة الآن. حاول مجددًا.': 'The administrator session could not be verified. Try again.',
  'أدخل كلمة مرور المشرف.': 'Enter the administrator password.',
  'إعداد دخول لوحة الإدارة غير مكتمل في أسرار المشروع.': 'The admin sign-in configuration is incomplete in project secrets.',
  'كلمة المرور غير صحيحة.': 'The password is incorrect.',
  'تعذر إنشاء جلسة الإدارة الآن. حاول مجددًا.': 'The administrator session could not be created. Try again.',
  'تعذر إنهاء جلسة الإدارة. أعد المحاولة قبل إغلاق الصفحة.': 'The administrator session could not be ended. Try again before closing the page.',
  'راجع عنوان الرسالة ونصها ثم حاول مجددًا.': 'Check the message title and body, then try again.',
  'انتظر قليلًا قبل إرسال حملة أخرى.': 'Wait briefly before sending another campaign.',
  'لا توجد أجهزة وافقت على الإشعارات بعد.': 'No devices have opted in to notifications yet.',
  'تعذر حفظ سجل الرسالة.': 'The message record could not be saved.',
  'وافق على إرسال متبقي أهدافك ومكوّنك المفضل لهذه الجلسة.': 'Consent to sharing your remaining targets and preferred ingredient for this session.',
  'بيانات المحتوى غير صالحة. تحقق من طول النصوص ورقم النسخة.': 'The content data is invalid. Check text lengths and the revision number.',
  'تم تعديل المحتوى من جلسة أخرى. حدّث البيانات ثم راجع تعديلاتك قبل الحفظ.': 'The content changed in another session. Refresh and review your edits before saving.',
  'اختر صورة واضحة للباركود ثم حاول مرة أخرى.': 'Choose a clear barcode image and try again.',
  'حجم الصورة كبير. اختر صورة أصغر.': 'The image is too large. Choose a smaller image.',
  'تعذر قراءة الصورة. اختر صورة باركود واضحة.': 'The image could not be read. Choose a clear barcode image.',
  'تعذر التحقق من حد المحاولات. حاول مرة أخرى بعد قليل.': 'The attempt limit could not be checked. Try again shortly.',
  'حاولت قراءة صور كثيرة. انتظر قليلًا ثم حاول مرة أخرى.': 'You have scanned too many images. Wait briefly, then try again.',
  'لم نعثر على باركود واضح في الصورة. جرّب صورة أقرب وأوضح.': 'No clear barcode was found. Try a closer, clearer image.',
  'تعذر قراءة هذه الصورة. جرّب صورة بصيغة أخرى أو أدخل الرقم يدويًا.': 'This image could not be read. Try another format or enter the number manually.',
  'المقطع غير متاح.': 'The clip is unavailable.',
  'تعذر تشغيل المقطع، حاول مجددًا.': 'The clip could not be played. Try again.',
  'تعذر تحميل المقطع الآن. يمكنك قراءة خطوات الأداء.': 'The clip is unavailable right now. You can read the exercise instructions.',
  'يجب تسجيل الدخول لتفعيل إشعارات هذا الجهاز.': 'Sign in to enable notifications on this device.',
  'تعذر تسجيل هذا الجهاز للإشعارات.': 'This device could not be registered for notifications.',
  'يجب تسجيل الدخول لإيقاف إشعارات هذا الجهاز.': 'Sign in to disable notifications on this device.',
  'رمز الجهاز غير صالح.': 'The device token is invalid.',
  'طلبات كثيرة. انتظر دقيقة ثم حاول.': 'Too many requests. Wait one minute and try again.',
  'الكود من حرفين إلى 20 حرفًا أو رقمًا.': 'The code must contain 2 to 20 letters or numbers.',
  'لا توجد وصفات منشورة بهذا الكود.': 'No published recipes were found for this code.',
  'تعذر تحميل الوصفات الآن.': 'Recipes could not be loaded right now.',
  'سجّل الدخول لإدارة كود وصفاتك.': 'Sign in to manage your recipe code.',
  'تعذر تحميل مجموعة وصفاتك.': 'Your recipe collection could not be loaded.',
  'سجّل الدخول لنشر وصفاتك.': 'Sign in to publish your recipes.',
  'تحقق من الكود والعنوان ووافق على النشر العام.': 'Check the code and title, then consent to public sharing.',
  'هذا الكود مستخدم. اختر كودًا آخر.': 'This code is already in use. Choose another.',
  'لم تُنشر الوصفات. حاول مرة أخرى.': 'The recipes were not published. Try again.',
  'سجّل الدخول لإلغاء النشر.': 'Sign in to unpublish.',
  'تعذر إلغاء النشر. حاول مرة أخرى.': 'The recipes could not be unpublished. Try again.',
  'سجّل الدخول أولًا.': 'Sign in first.',
  'تعذر التحقق من الاشتراك الآن.': 'The subscription could not be verified right now.',
  'أرسل صورة واحدة قديمة أو صورتي المنتج المحددتين، وليس كليهما.': 'Send either one legacy image or the two selected product images, not both.',
  'أرسل صورة الوجبة من حقل صورة الوجبة فقط.': 'Send the meal photo only in the meal-photo field.',
  'ابدأ المدرب المباشر ووافق على إرسال اللقطات أولًا.': 'Start the live coach and consent to sending frames first.',
};

export function localizeApiResponse<T>(value: T, language: AppLanguage, key = ''): T {
  if (language !== 'en') return value;
  if (typeof value === 'string') {
    if (['productName', 'brand', 'exerciseName', 'foodName', 'displayName', 'id', 'sourceId', 'sourceUrl'].includes(key)) return value;
    return (API_TEXT[value] ?? value) as T;
  }
  if (Array.isArray(value)) return value.map((item) => localizeApiResponse(item, language, key)) as T;
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([k, item]) => [k, localizeApiResponse(item, language, k)])) as T;
}

export function requestLanguage(req: Pick<Request, 'get'>): AppLanguage {
  return /^en(?:[-,;]|$)/i.test(req.get('accept-language')?.trim() ?? '') ? 'en' : 'ar';
}

/** Localize known, authored API messages at the JSON boundary; never translate user data. */
export function localizeJsonResponses(router: Router): void {
  router.use((req: Request, res: Response, next) => {
    const localizedResponse = res as Response & { [LOCALIZED_JSON_RESPONSE]?: boolean };
    if (!localizedResponse[LOCALIZED_JSON_RESPONSE]) {
      const originalJson = res.json.bind(res);
      res.json = ((payload: unknown) => originalJson(localizeApiResponse(payload, requestLanguage(req)))) as Response['json'];
      localizedResponse[LOCALIZED_JSON_RESPONSE] = true;
    }
    next();
  });
}
export function languageInstruction(req: Pick<Request, 'get'>): string {
  return requestLanguage(req) === 'en'
    ? '\nLANGUAGE OVERRIDE: Write all user-facing prose, names, explanations, warnings and questions in English, even if the input/history is Arabic. Preserve JSON keys, enum values, catalog IDs, units, quantities, source names, and user-authored names exactly. All existing safety and factual constraints still apply.'
    : '\nاكتب الشرح والأسئلة والتحذيرات الموجهة للمستخدم بالعربية، مع الحفاظ على مفاتيح JSON والمعرفات والوحدات والقيم وأسماء المستخدم كما هي.';
}
