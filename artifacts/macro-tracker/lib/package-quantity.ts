export type PackageAmount = {
  amount: number;
  unit: 'g' | 'ml';
};

const arabicDigits: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
};

export function parsePackageQuantity(value?: string): PackageAmount | null {
  if (!value?.trim()) return null;

  const normalized = value
    .replace(/[٠-٩۰-۹]/g, (digit) => arabicDigits[digit] ?? digit)
    .replace(/[٫،,]/g, '.')
    .trim();
  const match = normalized.match(
    /^(\d+(?:\.\d+)?)\s*(fl\s*oz|fluid\s*ounces?|kg|lbs?|pounds?|ounces?|oz|g|gr|grams?|جم|غ|l|ml|cl|مل|lit(?:er|re)s?)$/i,
  );
  if (!match) return null;

  const numericAmount = Number(match[1]);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) return null;
  const unit = match[2].toLowerCase().replace(/\s+/g, ' ').trim();

  if (['oz', 'ounce', 'ounces', 'lb', 'lbs', 'pound', 'pounds'].includes(unit)) {
    const factor = unit === 'oz' || unit === 'ounce' || unit === 'ounces' ? 28.349523125 : 453.59237;
    const amount = Math.round(numericAmount * factor * 100) / 100;
    return amount <= 10_000 ? { amount, unit: 'g' } : null;
  }

  if (['kg', 'g', 'gr', 'gram', 'grams', 'جم', 'غ'].includes(unit)) {
    const amount = unit === 'kg' ? numericAmount * 1000 : numericAmount;
    return amount <= 10_000 ? { amount, unit: 'g' } : null;
  }

  const amount = ['fl oz', 'fluid ounce', 'fluid ounces'].includes(unit)
    ? Math.round(numericAmount * 29.5735295625 * 100) / 100
    : unit === 'l' || unit === 'liter' || unit === 'litre' || unit === 'liters' || unit === 'litres'
      ? numericAmount * 1000
      : unit === 'cl'
        ? numericAmount * 10
        : numericAmount;
  return amount <= 10_000 ? { amount, unit: 'ml' } : null;
}

export function defaultConsumedAmount(
  packageQuantity: string | undefined,
  nutritionBasis: '100g' | '100ml',
): string {
  const parsed = parsePackageQuantity(packageQuantity);
  const expectedUnit = nutritionBasis === '100ml' ? 'ml' : 'g';
  return parsed?.unit === expectedUnit ? String(parsed.amount) : '';
}
