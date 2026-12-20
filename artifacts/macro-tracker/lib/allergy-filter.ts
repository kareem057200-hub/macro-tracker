export type FoodAllergyKey = 'gluten' | 'wheat' | 'dairy' | 'nuts';

const terms: Record<FoodAllergyKey, RegExp> = {
  gluten: /\b(gluten|wheat|barley|rye|spelt|durum)\b|قمح|شعير|جاودار|غلوتين/i,
  wheat: /\b(wheat|durum|spelt)\b|قمح/i,
  dairy: /\b(milk|dairy|lactose|whey|casein|cheese|yogurt|butter|cream)\b|حليب|ألبان|لاكتوز|مصل اللبن|كازين|جبن|لبن|زبادي|زبدة|قشطة/i,
  nuts: /\b(almond|peanut|cashew|walnut|hazelnut|pistachio|pecan|nut)\b|مكسرات|لوز|فول سوداني|كاجو|جوز|بندق|فستق|بيكان/i,
};

function normalize(value: string) {
  return value.normalize('NFKC').toLocaleLowerCase().replace(/[\u064B-\u065F\u0670]/g, '').replace(/\s+/g, ' ').trim();
}

export function foodMatchesAllergies(name: string, allergies: readonly FoodAllergyKey[]) {
  if (!name.trim() || allergies.length === 0) return false;
  const normalized = normalize(name);
  return allergies.some((allergy) => terms[allergy].test(normalized));
}

export function allergyLabel(key: FoodAllergyKey) {
  return key === 'gluten' ? 'الغلوتين'
    : key === 'wheat' ? 'القمح'
      : key === 'dairy' ? 'الحليب ومشتقاته'
        : 'المكسرات';
}
