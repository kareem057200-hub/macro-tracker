import { builtInFoodSearchAliases } from './food-name-alias';

const BARCODE_LENGTH = /^(?:\d{8}|\d{12,14})$/;

export function normalizeBarcodeDigits(value: string): string {
  return value
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/\D/g, '');
}

export function isBarcodeSearchQuery(value: string): boolean {
  const compact = value.replace(/[\s().-]/g, '');
  if (!/^[0-9٠-٩۰-۹]+$/.test(compact)) return false;
  return BARCODE_LENGTH.test(normalizeBarcodeDigits(compact));
}

export function normalizeFoodSearchText(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/gu, '')
    .replace(/\u0640/gu, '')
    .replace(/[أإآٱ]/gu, 'ا')
    .replace(/ة/gu, 'ه')
    .replace(/ى/gu, 'ي')
    .toLocaleLowerCase('ar')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function tokenVariants(token: string): string[] {
  const variants = [token];
  if (token.startsWith('ال') && token.length > 4) variants.push(token.slice(2));
  return variants;
}

export function matchesLocalFoodSearch(
  query: string,
  food: { id?: string; name: string; brand: string; barcode?: string; barcodeAliases?: string[]; searchAliases?: string[] },
): boolean {
  if (isBarcodeSearchQuery(query)) {
    const barcode = normalizeBarcodeDigits(query);
    return [food.barcode, ...(food.barcodeAliases ?? [])]
      .some((candidate) => normalizeBarcodeDigits(candidate ?? '') === barcode);
  }

  const queryTokens = normalizeFoodSearchText(query).split(/\s+/).filter(Boolean);
  if (queryTokens.length === 0) return false;
  const aliases = [...builtInFoodSearchAliases(food), ...(food.searchAliases ?? [])];
  const foodTokens = normalizeFoodSearchText(`${food.name} ${food.brand} ${aliases.join(' ')}`).split(/\s+/).filter(Boolean);
  return queryTokens.every((queryToken) =>
    tokenVariants(queryToken).some((queryVariant) =>
      foodTokens.some((foodToken) =>
        tokenVariants(foodToken).some((foodVariant) =>
          foodVariant === queryVariant ||
          (queryVariant.length >= 3 && foodVariant.includes(queryVariant)) ||
          (foodVariant.length >= 3 && queryVariant.includes(foodVariant)),
        ),
      ),
    ),
  );
}
