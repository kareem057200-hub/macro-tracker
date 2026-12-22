import { createHash, randomUUID } from 'node:crypto';
import { and, eq, or, sql } from 'drizzle-orm';
import { db, foodCorrectionsTable, verifiedFoodProductsTable, type FoodCorrectionValues } from '@workspace/db';
import {
  matchStoredFoodProduct,
  resolveStoredFoodProduct,
  type StoredFoodCandidate,
  type StoredFoodIdentity,
  type StoredFoodMatch,
  type StoredFoodMatchResolution,
} from './stored-food-match';
import {
  makeVerifiedProductKey,
  normalizeIdentityPart,
  normalizeProductBarcode,
  type VerifiedFoodProductInput,
} from './verified-food-products';

/** Barcode, exact package identity, or restaurant-item name plus brand. */
export function correctionKey(input: VerifiedFoodProductInput) {
  return makeVerifiedProductKey(input)
    ?? `item:${normalizeIdentityPart(input.productName)}|${normalizeIdentityPart(input.brand)}`;
}

export async function queueCorrection(
  input: VerifiedFoodProductInput & { basis: '100g' | '100ml' },
  oldValues: FoodCorrectionValues | null,
  newValues: FoodCorrectionValues,
) {
  await db.insert(foodCorrectionsTable).values({
    id: randomUUID(),
    productName: input.productName.trim().slice(0, 120),
    brand: input.brand.trim().slice(0, 120),
    barcode: normalizeProductBarcode(input.barcode) ?? null,
    packageSize: input.packageSize?.trim().slice(0, 80) || null,
    basis: input.basis,
    oldValues,
    newValues,
  });
}

/** Returns only admin-approved corrections that obey the same package matching rules. */
export async function findApprovedCorrection(
  input: VerifiedFoodProductInput,
): Promise<StoredFoodMatch<StoredFoodCandidate> | null> {
  const barcode = normalizeProductBarcode(input.barcode);
  if (barcode) {
    const barcodeRows = await db.select().from(verifiedFoodProductsTable).where(and(
      eq(verifiedFoodProductsTable.sourceType, 'admin'),
      eq(verifiedFoodProductsTable.barcode, barcode),
    ));
    return matchStoredFoodProduct(barcodeRows, input);
  }
  if (!input.brand.trim()) return null;
  const brandRows = await db.select().from(verifiedFoodProductsTable).where(and(
    eq(verifiedFoodProductsTable.sourceType, 'admin'),
    sql`lower(${verifiedFoodProductsTable.brand}) = lower(${input.brand.trim()})`,
  ));
  return matchStoredFoodProduct(brandRows, input);
}

/** Finds previously confirmed values without crossing package sizes or conflicting variants. */
export async function findStoredProduct(input: StoredFoodIdentity): Promise<StoredFoodMatchResolution> {
  const barcode = normalizeProductBarcode(input.barcode);
  if (barcode) {
    const barcodeRows = await db.select().from(verifiedFoodProductsTable)
      .where(eq(verifiedFoodProductsTable.barcode, barcode));
    return resolveStoredFoodProduct(barcodeRows, input);
  }
  if (!input.brand.trim()) return { status: 'no_match' };
  const brandRows = await db.select().from(verifiedFoodProductsTable)
    .where(sql`lower(${verifiedFoodProductsTable.brand}) = lower(${input.brand.trim()})`);
  return resolveStoredFoodProduct(brandRows, input);
}

/** Approves once and replaces any stored version of this exact product atomically. */
export async function approveCorrection(id: string) {
  return db.transaction(async (tx) => {
    const [item] = await tx.update(foodCorrectionsTable)
      .set({ status: 'approved', reviewedAt: new Date() })
      .where(and(eq(foodCorrectionsTable.id, id), eq(foodCorrectionsTable.status, 'pending')))
      .returning();
    if (!item) return false;

    const input = {
      productName: item.productName,
      brand: item.brand,
      barcode: item.barcode ?? undefined,
      packageSize: item.packageSize ?? undefined,
    };
    const key = correctionKey(input);
    const matches = [eq(verifiedFoodProductsTable.normalizedKey, key)];
    if (item.barcode) matches.push(eq(verifiedFoodProductsTable.barcode, item.barcode));
    await tx.delete(verifiedFoodProductsTable).where(or(...matches));
    await tx.insert(verifiedFoodProductsTable).values({
      id: createHash('sha256').update(key).digest('hex'),
      normalizedKey: key,
      barcode: item.barcode,
      fallbackKey: null,
      productName: item.productName,
      brand: item.brand,
      packageSize: item.packageSize,
      basis: item.basis,
      ...item.newValues,
      sourceType: 'admin',
    });
    return true;
  });
}
