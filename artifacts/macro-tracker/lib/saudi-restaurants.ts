import type { FoodProduct, FoodSearchProduct, IncompleteFoodProduct } from './foods';
import { restaurantRowsPart1 } from './saudi-restaurant-rows-1';

type Quality = 'official' | 'secondary' | 'partialOfficial' | 'partial';
type RestaurantRow = readonly [
  id: string,
  name: string,
  brand: number,
  calories: number,
  protein: number,
  carbs: number,
  fat: number,
  serving: string,
  unit: number,
  source: number,
  sourceId: string,
  aliases: readonly string[],
  quality: Quality,
  missingMask: number,
  note: string,
];

const sources = [
  'https://voltragym.com/guides/saudi-restaurants-calories/',
  'https://kiloappsa.com/ar/restaurants/kfc/',
  'https://kiloappsa.com/restaurants/albaik/',
  'https://www.mynetdiary.com/food/calories-in-albaik-chicken-nugget-piece-by-albaik-serving-29003406-0.html',
  'https://www.mynetdiary.com/food/calories-in-albaik-chicken-big-baik-sandwich-spicy-by-albaik-serving-28995493-0.html',
  'https://www.mynetdiary.com/food/calories-in-albaik-drumstick-by-albaik-serving-28995470-0.html',
  'https://www.mynetdiary.com/food/calories-in-albaik-fish-fillet-nugget-piece-by-albaik-serving-28995476-0.html',
  'https://www.mynetdiary.com/food/calories-in-albaik-coleslaw-by-albaik-serving-29003412-0.html',
  'https://kiloappsa.com/restaurants/mcdonalds/',
  'https://nutrola.app/ar/blog/kudu-saudi-calories',
  'https://kiloappsa.com/restaurants/kudu/',
  'https://nutrola.app/ar/blog/shawarmer-saudi-calories',
  'https://mamanoura.com/menu/grills?lang=en',
  'https://kiloappsa.com/restaurants/altazaj/',
  'https://voltragym.com/guides/kuwait-restaurants-protein/',
  'https://www.eatthismuch.com/calories/krispy-kreme-original-glazed-doughnut-542500',
  'https://simplemacros.com/restaurants/dunkin/',
  'https://nutraiq.app/food/dunkin/medium-hot-latte-with-whole-milk',
  'https://caloriecap.com/dunkin/iced-latte?size=medium',
  'https://tools.myfooddata.com/nutrition-facts/100207414/wt1',
  'https://images.kktestkitchen.com/ecomm/nutrition/11060-nutrition.pdf',
  'https://images.kktestkitchen.com/ecomm/nutrition/11240-nutrition.pdf',
  'https://images.kktestkitchen.com/ecomm/nutrition/11329-nutrition.pdf',
  'https://images.kktestkitchen.com/ecomm/nutrition/11464-nutrition.pdf',
  'https://images.kktestkitchen.com/ecomm/nutrition/11070-nutrition.pdf',
  'https://simplemacros.com/restaurants/krispy-kreme/',
  'https://www.starbucks.com/menu/product/407/hot/nutrition',
  'https://www.starbucks.com/menu/product/420/iced/nutrition',
  'https://www.starbucks.com/menu/product/418/hot/nutrition',
  'https://www.starbucks.com/menu/product/2123113/iced/nutrition',
  'https://simplemacros.com/restaurants/tim-hortons/',
  'http://dp.dominos.sa/nutritional_facts.pdf',
  'https://assets.ctfassets.net/xh7rnnohssst/20RRZU3eQoxVwkSNlIQZ1Q/cbd1e618776926dd7be6f12d38b840f0/nutritional-information-saudi-en-18082021.pdf',
  'https://littlecaesars.com/static/usnutritionguide.pdf',
  'https://malaysia.texaschicken.com/nutritionalinformation.pdf',
  'https://eu-west-3-146514239214-prod-bk-fz.s3.eu-west-3.amazonaws.com/en-PT/alergenos_%26_nutricional/2026/MANTEL+NUTRICIONAL+ESP+ING+07+OCTUBRE+2026.pdf',
  'https://www.hardees.com/nutritional-info',
  'https://www.subway.com/en-cy/-/media/Cyprus/Documents/Nutrition/MED-Nutritional-Information-C2-2026-ENG.pdf',
  'https://allergensandnutritions.popeyesuk.com/nutritional-information-table',
  'https://iamdieter.com/en/shawarma-house-saudi-menu-calories/',
  'https://hungerstation.com/sa-en/restaurants/regions/riyadh/shubra/shawarma-house-15955',
  'https://hungerstation.com/sa-en/restaurants/regions/jeddah/al-faisaliyah/protein-and-carbs-89205',
  'https://nutrola.app/ar/blog/al-tazaj-uae-calories',
  'https://arabicmenu.org/raydan-menu/',
  'https://arabicmenu.org/harat-menu/',
  'https://www.shakeshack.com.sg/wp-content/uploads/2023/10/Nurition-9.26.23-PDF.pdf',
  'https://store.daveshotchicken.com/wp-content/uploads/2026/06/DHC-Nutrition-Chart_FOODS.pdf',
  'https://s3.amazonaws.com/wingstop.com/assets/static/WSR18-0009-Corporate-NutritionalGuide-JumboWings-HR_OFFICAL.pdf',
  'https://www.pandaexpress.com/nutritioninformation',
  'https://www.pfchangs.com/nutrition/menu-nutritionals-to-go',
  'https://tgifridays.com/wp-content/uploads/2026/02/TGI-Fridays-SYSTEM-ANI-Document-Q1-2026-Rollout-post-02.17.2027v1.pdf',
  'https://www.myfooddiary.com/foods/7291052/raising-canes-chicken-finger',
  'https://www.myfooddiary.com/foods/7291058/raising-canes-chicken-sandwich',
  'https://www.myfooddiary.com/foods/7291066/raising-canes-3-finger-combo',
  'https://www.myfooddiary.com/foods/7291067/raising-canes-box-combo',
  'https://www.myfooddiary.com/foods/7291068/raising-canes-caniac-combo',
  'https://www.wendys.com/en-gb/menu-items/wendys-single',
  'https://www.wendys.com/en-gb/menu-items/spicy-chicken',
  'https://www.wendys.com/en-gb/menu-items/medium-fries',
  'https://www.wendys.com/en-gb/menu-items/baconator',
  'https://www.wendys.com/en-gb/menu-items/baconator-fries',
  'https://www.cinnabon.com/-/media/cinnabon/nutrition/nutritional-guide-domestic-042025.pdf?v=1&d=20250630T084309Z',
  'https://www.caffenero.com/uk/menu/coffee/product/mocha',
  'https://www.caffenero.com/uk/menu/drinks/hot-drinks/product/hot-chocolate',
  'https://www.caffenero.com/us/menu/coffee',
  'https://www.caffenero.com/us/menu/food/all-day-breakfast',
  'https://www.pret.co.uk/en-GB/products/UK006647/8oz-flat-white',
  'https://www.pret.co.uk/en-GB/products/UK000765/all-butter-croissant',
  'https://www.pret.co.uk/en-GB/products/UK000962/pole-and-line-caught-tuna-baguette?category=Sandwiches,%20baguettes,%20wraps%20and%20flatbreads',
  'https://www.pret.co.uk/en-GB/products/UK006823/chicken-caesar-bacon-baguette',
  'https://www.pret.co.uk/en-GB/products/UK001921/posh-cheddar-and-pickle-baguette',
  'https://costacoffemenu.co.uk/costa-flat-white-price/',
  'https://costacoffemenu.co.uk/costa-mocha-menu/',
  'https://www.paul-uk.com/paul-all-butter-croissants-x-4',
  'https://www.paul-uk.com/paul-pain-au-chocolat-x-4',
] as const;

const servingUnits = [
  'ساندويتش', 'وجبة', 'قطعة', 'عبوة', 'صحن', 'حصة', 'كوب', 'طبق', 'حبة', 'راب',
  'طلب كامل', 'بيتزا كاملة', 'ساندوتش', 'طلب', 'دجاجة', 'نصف دجاجة', 'لفة',
  'سلايدر', '10 قطع', '4 قطع', 'علبة',
] as const;

const brandTable: readonly (readonly [string, readonly string[]])[] = [
  ['كنتاكي السعودية (KFC)', ['كنتاكي', 'كي اف سي', 'kfc']],
  ['هرفي (Herfy)', ['هرفي', 'herfy']],
  ['البيك (Albaik)', ['البيك', 'بيك', 'albaik', 'al baik']],
  ["McDonald's السعودية", ['ماكدونالدز', 'ماك', 'mcdonalds', 'mcdonald']],
  ['كودو (Kudu)', ['كودو', 'kudu']],
  ['شاورمر (Shawarmer)', ['شاورمر', 'shawarmer', 'شاورما']],
  ['ماما نورة (Mama Noura)', ['ماما نورة', 'ماما نوره', 'mama noura', 'mamanoura']],
  ['الطازج (AlTazaj)', ['الطازج', 'طازج', 'altazaj', 'al tazaj']],
  ['كالو (Calo)', ['كالو', 'calo', 'دايت', 'وجبات']],
  ['بيك (PICK)', ['بيك صحي', 'pick', 'بروتين', 'دايت']],
  ['كريسبي كريم (Krispy Kreme)', ['كريسبي كريم', 'كريم', 'krispy kreme', 'دونات', 'donut']],
  ["دانكن (Dunkin')", ['دانكن', 'دانكن دونتس', 'dunkin', 'دونات', 'donut']],
  ['ستاربكس (Starbucks)', ['ستاربكس', 'قهوة', 'لاتيه', 'starbucks']],
  ['تيم هورتنز (Tim Hortons)', ['تيم هورتنز', 'تيم هورتونز', 'دونات', 'قهوة', 'tim hortons']],
  ["دومينوز بيتزا (Domino's)", ['دومينوز', 'دومينوز بيتزا', 'بيتزا', 'dominos', "domino's"]],
  ["بابا جونز (Papa John's)", ['بابا جونز', 'بيتزا', 'papa johns', "papa john's"]],
  ['ليتل سيزرز (Little Caesars)', ['ليتل سيزرز', 'سيزرز', 'بيتزا', 'little caesars']],
  ['تكساس تشيكن (Texas Chicken)', ['تكساس', 'تكساس تشيكن', 'دجاج', 'texas chicken']],
  ['برجر كنج (Burger King)', ['برجر كنج', 'كنج', 'وابر', 'برجر', 'burger king', 'bk']],
  ["هارديز (Hardee's)", ['هارديز', 'سوبر ستار', 'برجر', 'hardees', "hardee's"]],
  ['صب واي (Subway)', ['صب واي', 'صبواي', 'ساندويتش', 'subway']],
  ['بوب آيز (Popeyes)', ['بوب آيز', 'بوب ايز', 'بوبايز', 'دجاج', 'popeyes']],
  ['بيت الشاورما (Shawarma House)', ['بيت الشاورما', 'شاورما', 'shawarma house']],
  ['بروتين وكارب (Protein & Carbs)', ['بروتين وكارب', 'جدة', 'صحي', 'أرز', 'سمك', 'protein and carbs']],
  ['ريدان (Raydan)', ['ريدان', 'مضغوط', 'مندي', 'أرز', 'raydan']],
  ['حارات (Harat)', ['حارات', 'كبسة', 'سمك', 'harat']],
  ['شيك شاك (Shake Shack)', ['شيك شاك', 'برجر', 'shake shack']],
  ["ديفز هوت تشيكن (Dave's Hot Chicken)", ['ديفز', 'ديفز هوت تشيكن', 'دجاج', 'daves', "dave's"]],
  ['وينجزتوب (Wingstop)', ['وينجزتوب', 'أجنحة', 'دجاج', 'wingstop']],
  ['باندا إكسبرس (Panda Express)', ['باندا', 'باندا إكسبرس', 'آسيوي', 'أرز', 'panda express']],
  ["بي إف تشانغز (P.F. Chang's)", ['بي إف تشانغز', 'بي اف تشانغز', 'تشانغز', 'آسيوي', "p.f. chang's", 'pf changs']],
  ['تي جي آي فرايديز (TGI Fridays)', ['تي جي آي فرايديز', 'فرايديز', 'tgi fridays', 'fridays']],
  ["ريزينج كينز (Raising Cane's)", ['ريزينج كينز', 'كينز', 'دجاج', 'raising canes', "raising cane's"]],
  ["وينديز (Wendy's)", ['وينديز', 'برجر', 'wendys', "wendy's"]],
  ['سينابون (Cinnabon)', ['سينابون', 'رول', 'حلى', 'قهوة', 'cinnabon']],
  ['كافيه نيرو (Caffè Nero)', ['كافيه نيرو', 'نيرو', 'قهوة', 'كوفي', 'caffe nero']],
  ['بريت أ مانجيه (Pret A Manger)', ['بريت أ مانجيه', 'بريت', 'قهوة', 'كوفي', 'pret']],
  ['كوستا كوفي (Costa Coffee)', ['كوستا', 'كوستا كوفي', 'قهوة', 'كوفي', 'costa']],
  ['بول (PAUL)', ['بول', 'مخبوزات', 'كرواسون', 'كوفي', 'paul']],
];

const baseAliases = ['مطاعم', 'مطعم', 'restaurant', 'restaurants'];
const uniqueRestaurantRows = new Map<string, RestaurantRow>();
for (const row of restaurantRowsPart1) {
  uniqueRestaurantRows.set(row[0], row as RestaurantRow);
}
const restaurantRows = [...uniqueRestaurantRows.values()];
const missingFields = [[1, 'البروتين'], [2, 'الكربوهيدرات'], [4, 'الدهون']] as const;
const officialReason = 'مصدر رسمي: القيم الغذائية الكاملة من المصدر الرسمي المرتبط.';
const secondaryReason = 'مصدر ثانوي: القيم الكاملة من مصدر غذائي غير رسمي؛ راجع المصدر لاحتمال اختلافها عن ملصق المطعم.';

function reasonFor(row: RestaurantRow, missingNutrition: string[]): string {
  const quality = row[12];
  const note = row[14];
  if (quality === 'official') return note.startsWith('مصدر رسمي:') ? note : note ? `مصدر رسمي: ${note}` : officialReason;
  if (quality === 'secondary') return note.startsWith('مصدر ثانوي:') ? note : note ? `مصدر ثانوي: ${note}` : secondaryReason;
  const noteCopy = note ? ` ${note}` : '';
  if (quality === 'partialOfficial') {
    return `مصدر رسمي جزئي: السعرات من صفحة الشركة الرسمية.${noteCopy} الماكروز غير المتوفرة: ${missingNutrition.join('، ')}.`;
  }
  return `مصدر ثانوي: السجل لا يحتوي كامل الماكروز.${noteCopy} السعرات من المصدر المرتبط، والماكروز غير المتوفرة: ${missingNutrition.join('، ')}. لا نعاملها كصفر.`;
}

export const saudiRestaurantFoods: FoodSearchProduct[] = restaurantRows.map((row) => {
  const [id, name, brandIndex, calories, protein, carbs, fat, serving, unitIndex, sourceIndex, sourceId, aliases, quality, missingMask] = row;
  const [brand, commonAliases] = brandTable[brandIndex];
  const missingNutrition = missingFields
    .filter(([bit]) => (missingMask & bit) !== 0)
    .map(([, label]) => label);
  const shared = {
    id,
    name,
    brand,
    nutritionBasis: 'serving' as const,
    serving,
    servingUnit: servingUnits[unitIndex],
    catalog: 'saudi' as const,
    marketCountry: 'Saudi Arabia' as const,
    source: 'manual' as const,
    sourceId,
    sourceUrl: sources[sourceIndex],
    searchAliases: [...baseAliases, ...commonAliases, ...aliases],
  };
  if (quality === 'partial' || quality === 'partialOfficial') {
    const incomplete: IncompleteFoodProduct = {
      ...shared,
      calories,
      ...((missingMask & 1) === 0 ? { protein } : {}),
      ...((missingMask & 2) === 0 ? { carbs } : {}),
      ...((missingMask & 4) === 0 ? { fat } : {}),
      nutritionComplete: false,
      nutritionIsApproximate: true,
      nutritionConfidence: 'low',
      nutritionConfidenceReason: reasonFor(row, missingNutrition),
      missingNutrition,
    };
    return incomplete;
  }
  const complete: FoodProduct = {
    ...shared,
    calories,
    protein,
    carbs,
    fat,
    nutritionComplete: true,
    nutritionIsApproximate: quality !== 'official',
    nutritionConfidence: quality === 'official' ? 'high' : 'medium',
    nutritionConfidenceReason: reasonFor(row, []),
  };
  return complete;
});
