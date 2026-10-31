// USDA SR Legacy, CC0. Never merge this catalog into the OFF ODbL catalog.
// Values transcribed from https://fdc.nal.usda.gov/portal-data/external/{id}
// on 2026-10-27; nutrient IDs 1008 (kcal), 1003, 1005, 1004 (g).
// All values are per 100g EDIBLE portion, not whole fruit/bone/shell weight.
export const referenceFoods = [
  { id: '169928', name: 'خوخ أصفر طازج', raw: true, portion: 'نيء، دون النواة', aliases: ['خوخ', 'خوخه', 'خوخة', 'peach', 'peaches', 'yellow peach'], calories: 39, protein: 0.91, carbs: 9.54, fat: 0.25 },
  { id: '171688', name: 'تفاح طازج بالقشر', raw: true, portion: 'نيء بالقشر، دون القلب والبذور', aliases: ['تفاح', 'تفاحة', 'تفاحه', 'تفاح بالقشر', 'apple', 'apples', 'apple with skin'], calories: 52, protein: 0.26, carbs: 13.8, fat: 0.17 },
  { id: '173944', name: 'موز نيء دون القشر', raw: true, portion: 'نيء، اللب دون القشر', aliases: ['موز', 'موزة', 'موزه', 'موز بدون قشر', 'banana', 'bananas', 'peeled banana'], calories: 89, protein: 1.09, carbs: 22.8, fat: 0.33 },
  { id: '169097', name: 'برتقال نيء دون القشر', raw: true, portion: 'نيء، اللب دون القشر والبذور', aliases: ['برتقال', 'برتقالة', 'برتقاله', 'orange', 'oranges', 'peeled orange'], calories: 47, protein: 0.94, carbs: 11.8, fat: 0.12 },
  { id: '169910', name: 'مانجو نيء دون القشر والنواة', raw: true, portion: 'نيء، اللب دون القشر والنواة', aliases: ['مانجو', 'مانجا', 'mango', 'mangos', 'mangoes'], calories: 60, protein: 0.82, carbs: 15, fat: 0.38 },
  { id: '170393', name: 'جزر نيء', raw: true, portion: 'نيء، الجذر الصالح للأكل دون الأطراف', aliases: ['جزر', 'جزرة', 'carrot', 'carrots'], calories: 41, protein: 0.93, carbs: 9.58, fat: 0.24 },
  { id: '168462', name: 'سبانخ نيئة', raw: true, portion: 'نيء، الجزء الصالح للأكل', aliases: ['سبانخ', 'spinach'], calories: 23, protein: 2.86, carbs: 3.63, fat: 0.39 },
  // Preparation is required for staples/proteins: no bare rice/chicken/egg aliases.
  { id: '170026', name: 'بطاطس نيئة بالقشر', raw: false, portion: 'نيء، اللب والقشر', aliases: ['بطاطس نيئة بالقشر', 'بطاطا نيئة بالقشر', 'raw potato with skin', 'raw potatoes with skin'], calories: 77, protein: 2.05, carbs: 17.5, fat: 0.09 },
  { id: '169756', name: 'أرز أبيض طويل الحبة نيء غير مدعم', raw: false, portion: 'الحبوب النيئة الجافة، أبيض طويل الحبة غير مدعم', aliases: ['ارز ابيض طويل الحبة نيء غير مدعم', 'رز ابيض طويل الحبة نيء غير مدعم', 'raw unenriched long grain white rice'], calories: 365, protein: 7.13, carbs: 80, fat: 0.66 },
  { id: '168878', name: 'أرز أبيض طويل الحبة مطبوخ مدعم', raw: false, portion: 'مطبوخ، أبيض طويل الحبة مدعم، دون إضافات', aliases: ['ارز ابيض طويل الحبة مطبوخ مدعم', 'رز ابيض طويل الحبة مطبوخ مدعم', 'cooked enriched long grain white rice'], calories: 130, protein: 2.69, carbs: 28.2, fat: 0.28 },
  { id: '171077', name: 'صدر دجاج نيء دون جلد أو عظم', raw: false, portion: 'نيء، لحم الصدر فقط دون الجلد والعظم', aliases: ['صدر دجاج نيء بدون جلد وعظم', 'raw skinless boneless chicken breast'], calories: 120, protein: 22.5, carbs: 0, fat: 2.62 },
  { id: '171477', name: 'صدر دجاج محمص بالفرن دون جلد أو عظم', raw: false, portion: 'محمص بالفرن، لحم الصدر فقط دون الجلد والعظم أو إضافات', aliases: ['صدر دجاج محمص بالفرن بدون جلد وعظم', 'roasted chicken breast meat only', 'roasted skinless boneless chicken breast'], calories: 165, protein: 31, carbs: 0, fat: 3.57 },
  { id: '173424', name: 'بيض كامل مسلوق جيدًا دون القشرة', raw: false, portion: 'مسلوق جيدًا، البياض والصفار دون القشرة', aliases: ['بيض مسلوق جيدا', 'بيضة مسلوقة جيدا', 'hard boiled egg', 'hard boiled eggs'], calories: 155, protein: 12.6, carbs: 1.12, fat: 10.6 },
  // Verified directly against the USDA public portal records on 2026-10-31.
  { id: '173709', name: 'تونة خفيفة معلبة بالماء ومصفاة', raw: false, portion: 'معلبة بالماء، الجزء المصفى فقط', aliases: ['تونة بالماء مصفاة', 'canned light tuna in water drained'], calories: 86, protein: 19.4, carbs: 0, fat: 0.96 },
  { id: '173708', name: 'تونة خفيفة معلبة بالزيت ومصفاة', raw: false, portion: 'معلبة بالزيت، الجزء المصفى فقط', aliases: ['تونة بالزيت مصفاة', 'canned light tuna in oil drained'], calories: 198, protein: 29.1, carbs: 0, fat: 8.21 },
  { id: '171413', name: 'زيت زيتون', raw: false, portion: 'زيت زيتون للطهي أو السلطة', aliases: ['زيت زيتون', 'olive oil'], calories: 884, protein: 0, carbs: 0, fat: 100 },
  { id: '172686', name: 'خبز قمح', raw: false, portion: 'خبز قمح جاهز للأكل', aliases: ['خبز قمح', 'wheat bread'], calories: 274, protein: 10.7, carbs: 47.5, fat: 4.53 },
] as const;
