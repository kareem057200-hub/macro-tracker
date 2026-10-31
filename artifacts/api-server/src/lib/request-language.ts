import type { Request, Response, Router } from 'express';

export type AppLanguage = 'ar' | 'en';
const API_TEXT: Record<string, string> = {
  'تحقق من الصورة وتفاصيل المنتج ثم حاول مرة أخرى.': 'Check the image and product details, then try again.',
  'وافق على إرسال البيانات للتحليل قبل المتابعة.': 'Consent to sending the information for analysis before continuing.',
  'أرفق صورة واضحة للملصق أو اكتب تفاصيل كافية عن الطعام.': 'Attach a clear label photo or provide enough food details.',
  'صيغة الصورة غير صالحة. اختر الصورة من جديد.': 'The image format is invalid. Choose the image again.',
  'طعام غير واضح': 'Unclear food',
  'لم يتضح نوع الطعام بما يكفي لاختيار مرجع ثابت. اذكر اسم الطعام أو مكوناته أو التقط صورة أوضح؛ لا تحتاج إلى كتابة السعرات.': 'The food could not be identified well enough to select a fixed reference. Name the food or its ingredients, or take a clearer photo. You do not need to enter the calories.',
  'وضح اسم الطعام أو مكوناته': 'Specify the food name or its ingredients.',
  'تعذر تقدير الوجبة الآن. حاول وصف المكونات أو أعد المحاولة.': 'The meal cannot be estimated right now. Describe its ingredients or try again.',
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
    const originalJson = res.json.bind(res);
    res.json = ((payload: unknown) => originalJson(localizeApiResponse(payload, requestLanguage(req)))) as Response['json'];
    next();
  });
}
export function languageInstruction(req: Pick<Request, 'get'>): string {
  return requestLanguage(req) === 'en'
    ? '\nLANGUAGE OVERRIDE: Write all user-facing prose, names, explanations, warnings and questions in English, even if the input/history is Arabic. Preserve JSON keys, enum values, catalog IDs, units, quantities, source names, and user-authored names exactly. All existing safety and factual constraints still apply.'
    : '\nاكتب الشرح والأسئلة والتحذيرات الموجهة للمستخدم بالعربية، مع الحفاظ على مفاتيح JSON والمعرفات والوحدات والقيم وأسماء المستخدم كما هي.';
}
