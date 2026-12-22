export type StoredFoodCandidate = {
  barcode: string | null;
  productName: string;
  brand: string;
  packageSize: string | null;
  basis: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number | null;
  sugar: number | null;
  sodium: number | null;
  potassium: number | null;
  sourceType: string;
  sourceId?: string | null;
  sourceUrl?: string | null;
};

export type StoredFoodIdentity = {
  barcode?: string;
  productName: string;
  brand: string;
  packageSize?: string;
};

export type StoredFoodMatch<T extends StoredFoodCandidate = StoredFoodCandidate> = {
  product: T;
  needsPackageReview: boolean;
};

export type StoredFoodMatchResolution<T extends StoredFoodCandidate = StoredFoodCandidate> =
  | ({ status: 'match' } & StoredFoodMatch<T>)
  | { status: 'no_match' | 'size_mismatch' | 'conflict' };

function normalizeText(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[أإآٱ]/gu, 'ا')
    .replace(/ى/gu, 'ي')
    .replace(/ة/gu, 'ه')
    .replace(/\u0640/gu, '')
    .toLocaleLowerCase()
    .replace(/[٠-٩۰-۹]/g, (digit) => {
      const digits: Record<string, string> = {
        '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
        '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
        '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
        '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
      };
      return digits[digit] ?? digit;
    })
    .replace(/[٫،,]/g, '.')
    .replace(/\s+/g, ' ')
    .trim();
}

function words(value: string): string {
  return normalizeText(value)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .sort()
    .join(' ');
}

function productWords(value: string): string {
  return words(normalizeText(value).replace(
    /\d+(?:\.\d+)?\s*(?:fl\s*oz|fluid\s*ounces?|كيلوجرام|كيلوغرام|كيلو|كغ|kg|kgs?|lbs?|pounds?|ounces?|oz|grams?|gram|gr|g|جم|جرام|غرام|غ|lit(?:er|re)s?|l|ml|cl|ملل|مل|مليلتر|لتر)(?!\s*(?:protein|بروتين|carb|كارب|carbohydrate|sugar|سكر|fat|دهون|fiber|fibre|الياف|صوديوم|sodium|calories?|سعرات))/gi,
    ' ',
  ));
}

function parsePackageSize(value: string): { amount: number; unit: 'g' | 'ml' } | null {
  const normalized = normalizeText(value);
  const match = normalized.match(
    /(\d+(?:\.\d+)?)\s*(fl\s*oz|fluid\s*ounces?|كيلوجرام|كيلوغرام|كيلو|كغ|kg|kgs?|lbs?|pounds?|ounces?|oz|grams?|gram|gr|g|جم|جرام|غرام|غ|lit(?:er|re)s?|l|ml|cl|ملل|مل|مليلتر|لتر)/i,
  );
  if (!match) return null;
  const quantity = Number(match[1]);
  if (!Number.isFinite(quantity) || quantity <= 0) return null;
  const unit = match[2].toLowerCase().replace(/\s+/g, ' ').trim();
  if (/^(?:kg|kgs?|كيلوجرام|كيلوغرام|كيلو|كغ)$/.test(unit)) return { amount: quantity * 1000, unit: 'g' };
  if (/^(?:g|gr|gram|grams?|جم|جرام|غرام|غ)$/.test(unit)) return { amount: quantity, unit: 'g' };
  if (/^(?:l|liter|litre|liters|litres|لتر)$/.test(unit)) return { amount: quantity * 1000, unit: 'ml' };
  if (/^(?:cl)$/.test(unit)) return { amount: quantity * 10, unit: 'ml' };
  if (/^(?:ml|مل|ملل|مليلتر)$/.test(unit)) return { amount: quantity, unit: 'ml' };
  if (/^(?:fl oz|fluid ounce|fluid ounces)$/.test(unit)) {
    return { amount: Math.round(quantity * 29.5735295625 * 100) / 100, unit: 'ml' };
  }
  if (/^(?:oz|ounce|ounces|lb|lbs|pound|pounds|fl oz|fluid ounce|fluid ounces)$/.test(unit)) {
    const factor = /^(?:lb|lbs|pound|pounds)$/.test(unit) ? 453.59237 : 28.349523125;
    return { amount: Math.round(quantity * factor * 100) / 100, unit: 'g' };
  }
  return null;
}

export function packageSizeForIdentity(explicit: string | null | undefined, productName: string) {
  if (explicit?.trim()) return explicit.trim();
  const matches = normalizeText(productName).matchAll(
    /\d+(?:\.\d+)?\s*(?:fl\s*oz|fluid\s*ounces?|كيلوجرام|كيلوغرام|كيلو|كغ|kg|kgs?|lbs?|pounds?|ounces?|oz|grams?|gram|gr|g|جم|جرام|غرام|غ|lit(?:er|re)s?|l|ml|cl|ملل|مل|مليلتر|لتر)(?!\s*(?:protein|بروتين|carb|كارب|carbohydrate|sugar|سكر|fat|دهون|fiber|fibre|الياف|صوديوم|sodium|calories?|سعرات))/gi,
  );
  return matches.next().value?.[0];
}

function knownPackageSize(explicit: string | null | undefined, productName: string) {
  const value = packageSizeForIdentity(explicit, productName);
  return value ? parsePackageSize(value) : null;
}

function sizesEqual(
  first: { amount: number; unit: 'g' | 'ml' },
  second: { amount: number; unit: 'g' | 'ml' },
) {
  return first.unit === second.unit && Math.abs(first.amount - second.amount) <= 0.01;
}

function valuesConflict(candidates: StoredFoodCandidate[]) {
  const numericKeys = [
    'calories', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'sodium', 'potassium',
  ] as const;
  return candidates.some((candidate, index) => {
    if (index === 0 || candidate.basis !== candidates[0].basis) return index > 0;
    return candidates.slice(0, index).some((previous) =>
      numericKeys.some((key) => {
        const current = candidate[key];
        const earlier = previous[key];
        return current !== null && earlier !== null && Math.abs(current - earlier) > 0.01;
      }),
    );
  });
}

function preferred<T extends StoredFoodCandidate>(candidates: T[]): T | null {
  const rank: Record<string, number> = { admin: 0, label: 1, web: 2 };
  return [...candidates].sort((first, second) =>
    (rank[first.sourceType] ?? 3) - (rank[second.sourceType] ?? 3),
  )[0] ?? null;
}

/**
 * Match confirmed products by barcode first, then exact normalized name + brand.
 * Size-less fallback is allowed only when every candidate has non-conflicting values.
 */
export function resolveStoredFoodProduct<T extends StoredFoodCandidate>(
  candidates: T[],
  identity: StoredFoodIdentity,
): StoredFoodMatchResolution<T> {
  const barcode = identity.barcode?.replace(/\D/g, '') ?? '';
  if (barcode) {
    const barcodeMatches = candidates.filter((candidate) =>
      candidate.barcode?.replace(/\D/g, '') === barcode,
    );
    if (barcodeMatches.length) {
      const requestedSize = knownPackageSize(identity.packageSize, identity.productName);
      const barcodeCandidatesWithMatchingSize = barcodeMatches.filter((candidate) => {
        const storedSize = knownPackageSize(candidate.packageSize, candidate.productName);
        return !(requestedSize && storedSize && !sizesEqual(requestedSize, storedSize));
      });
      if (!barcodeCandidatesWithMatchingSize.length) return { status: 'size_mismatch' };
      const exactSize = requestedSize && barcodeCandidatesWithMatchingSize.some((candidate) => {
        const storedSize = knownPackageSize(candidate.packageSize, candidate.productName);
        return storedSize && sizesEqual(requestedSize, storedSize);
      });
      const candidatesToUse = exactSize
        ? barcodeCandidatesWithMatchingSize.filter((candidate) => {
            const storedSize = knownPackageSize(candidate.packageSize, candidate.productName);
            return storedSize && sizesEqual(requestedSize!, storedSize);
          })
        : barcodeCandidatesWithMatchingSize;
      if (valuesConflict(candidatesToUse)) return { status: 'conflict' };
      const product = preferred(candidatesToUse);
      return product ? { status: 'match', product, needsPackageReview: !exactSize } : { status: 'no_match' };
    }
    return { status: 'no_match' };
  }

  const wantedName = productWords(identity.productName);
  const wantedBrand = words(identity.brand);
  if (!wantedName || !wantedBrand) return { status: 'no_match' };
  const nameAndBrandMatches = candidates.filter((candidate) =>
    productWords(candidate.productName) === wantedName && words(candidate.brand) === wantedBrand,
  );
  if (!nameAndBrandMatches.length) return { status: 'no_match' };

  const requestedSize = knownPackageSize(identity.packageSize, identity.productName);
  const compatible = nameAndBrandMatches.filter((candidate) => {
    const storedSize = knownPackageSize(candidate.packageSize, candidate.productName);
    return !(requestedSize && storedSize && !sizesEqual(requestedSize, storedSize));
  });
  if (!compatible.length) return { status: 'size_mismatch' };

  const exactSize = requestedSize
    ? compatible.filter((candidate) => {
        const storedSize = knownPackageSize(candidate.packageSize, candidate.productName);
        return storedSize && sizesEqual(requestedSize, storedSize);
      })
    : [];
  if (exactSize.length) {
    if (valuesConflict(exactSize)) return { status: 'conflict' };
    const product = preferred(exactSize);
    return product ? { status: 'match', product, needsPackageReview: false } : { status: 'no_match' };
  }

  const unknownSize = compatible.filter((candidate) =>
    !requestedSize || !knownPackageSize(candidate.packageSize, candidate.productName),
  );
  if (!unknownSize.length) return { status: 'no_match' };
  if (valuesConflict(unknownSize)) return { status: 'conflict' };
  const product = preferred(unknownSize);
  return product ? { status: 'match', product, needsPackageReview: true } : { status: 'no_match' };
}

export function matchStoredFoodProduct<T extends StoredFoodCandidate>(
  candidates: T[],
  identity: StoredFoodIdentity,
): StoredFoodMatch<T> | null {
  const result = resolveStoredFoodProduct(candidates, identity);
  return result.status === 'match'
    ? { product: result.product, needsPackageReview: result.needsPackageReview }
    : null;
}
