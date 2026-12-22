import { createHash } from 'node:crypto';
import { eq, or } from 'drizzle-orm';
import { db, verifiedFoodProductsTable, type VerifiedFoodProductRow } from '@workspace/db';

export type VerifiedFoodProductInput = {
  barcode?: string;
  productName: string;
  brand: string;
  packageSize?: string;
};

export type VerifiedFoodProductConfirmation = VerifiedFoodProductInput & {
  basis: '100g' | '100ml';
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number | null;
  sugar?: number | null;
  sodium?: number | null;
  potassium?: number | null;
  sourceType: 'label' | 'web';
  sourceId?: string;
  sourceUrl?: string;
};

export function normalizeIdentityPart(value: string) {
  return value
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[أإآٱ]/gu, 'ا')
    .replace(/ى/gu, 'ي')
    .replace(/ة/gu, 'ه')
    .replace(/[\u0640]/gu, '')
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function normalizePackageSize(value: string) {
  return normalizeIdentityPart(value)
    .replace(/(\d)\s+(?=(?:kg|g|ml|l|oz|lb)\b)/g, '$1')
    .replace(/\s*[x×]\s*/g, 'x');
}

export function normalizeProductBarcode(value: unknown) {
  if (typeof value !== 'string') return undefined;
  const digits = value.replace(/\D/g, '');
  return /^(?:\d{8}|\d{12,14})$/.test(digits) ? digits : undefined;
}

export function makeVerifiedProductKey(input: VerifiedFoodProductInput) {
  const barcode = normalizeProductBarcode(input.barcode);
  if (barcode) return `barcode:${barcode}`;
  return makeVerifiedProductFallbackKey(input);
}

export function makeVerifiedProductFallbackKey(input: VerifiedFoodProductInput) {
  const name = normalizeIdentityPart(input.productName);
  const brand = normalizeIdentityPart(input.brand);
  const packageSize = normalizePackageSize(input.packageSize ?? '');
  if (name && brand && packageSize) return `product:${name}|${brand}|${packageSize}`;
  return null;
}

function rowId(key: string) {
  return createHash('sha256').update(key).digest('hex');
}

export async function findVerifiedFoodProduct(
  input: VerifiedFoodProductInput,
): Promise<VerifiedFoodProductRow | null> {
  const barcode = normalizeProductBarcode(input.barcode);
  if (barcode) {
    const barcodeMatches = await db.select().from(verifiedFoodProductsTable)
      .where(eq(verifiedFoodProductsTable.barcode, barcode))
      .limit(2);
    const row = barcodeMatches.length === 1 ? barcodeMatches[0] : null;
    if (!row) return null;
    const expectedPackage = normalizePackageSize(input.packageSize ?? '');
    const storedPackage = normalizePackageSize(row.packageSize ?? '');
    if (!expectedPackage || !storedPackage || expectedPackage !== storedPackage) return null;
    return row;
  }

  const clauses = [];
  const key = makeVerifiedProductKey(input);
  if (key) clauses.push(eq(verifiedFoodProductsTable.normalizedKey, key));
  const fallbackKey = makeVerifiedProductFallbackKey(input);
  if (fallbackKey) clauses.push(eq(verifiedFoodProductsTable.fallbackKey, fallbackKey));
  if (clauses.length === 0) return null;

  const matches = await db.select().from(verifiedFoodProductsTable)
    .where(clauses.length === 1 ? clauses[0] : or(...clauses))
    .limit(2);
  if (matches.length !== 1) return null;
  const row = matches[0];
  if (!row) return null;

  const expectedName = normalizeIdentityPart(input.productName);
  const expectedPackage = normalizePackageSize(input.packageSize ?? '');
  const exactName = !expectedName || normalizeIdentityPart(row.productName) === expectedName;
  const exactPackage = !expectedPackage || normalizePackageSize(row.packageSize ?? '') === expectedPackage;
  if (!key || row.normalizedKey !== key || !exactName || !exactPackage) return null;
  return row;
}

export async function saveVerifiedFoodProduct(
  input: VerifiedFoodProductConfirmation,
): Promise<VerifiedFoodProductRow | null> {
  const normalizedKey = makeVerifiedProductKey(input);
  if (!normalizedKey) return null;
  const barcode = normalizeProductBarcode(input.barcode) ?? null;
  const now = new Date();
  const values = {
    id: rowId(normalizedKey),
    barcode,
    normalizedKey,
    fallbackKey: makeVerifiedProductFallbackKey(input),
    productName: input.productName.trim().slice(0, 120),
    brand: input.brand.trim().slice(0, 120),
    packageSize: input.packageSize?.trim().slice(0, 80) || null,
    basis: input.basis,
    calories: input.calories,
    protein: input.protein,
    carbs: input.carbs,
    fat: input.fat,
    fiber: input.fiber ?? null,
    sugar: input.sugar ?? null,
    sodium: input.sodium ?? null,
    potassium: input.potassium ?? null,
    sourceType: input.sourceType,
    sourceId: input.sourceId?.trim().slice(0, 300) || null,
    sourceUrl: input.sourceUrl?.trim().slice(0, 2000) || null,
    confirmedAt: now,
    updatedAt: now,
  };
  const [saved] = await db.insert(verifiedFoodProductsTable)
    .values(values)
    .onConflictDoUpdate({
      target: verifiedFoodProductsTable.normalizedKey,
      set: values,
    })
    .returning();
  return saved ?? null;
}
