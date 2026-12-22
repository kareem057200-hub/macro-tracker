import { createHash, randomUUID } from 'node:crypto';
import { and, eq, or } from 'drizzle-orm';
import { db, foodCorrectionsTable, verifiedFoodProductsTable, type FoodCorrectionValues } from '@workspace/db';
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

/** Returns only admin-approved corrections matching the exact product identity. */
export async function findApprovedCorrection(input: VerifiedFoodProductInput) {
  const barcode = normalizeProductBarcode(input.barcode);
  const key = correctionKey(input);
  const where = barcode
    ? or(eq(verifiedFoodProductsTable.barcode, barcode), eq(verifiedFoodProductsTable.normalizedKey, key))
    : eq(verifiedFoodProductsTable.normalizedKey, key);
  const [row] = await db.select().from(verifiedFoodProductsTable).where(and(
    eq(verifiedFoodProductsTable.sourceType, 'admin'),
    where,
  )).limit(1);
  if (!row) return null;
  const sameName = normalizeIdentityPart(row.productName) === normalizeIdentityPart(input.productName);
  const sameBrand = normalizeIdentityPart(row.brand) === normalizeIdentityPart(input.brand);
  if (!sameName || !sameBrand || (barcode && row.barcode !== barcode)) return null;
  return row;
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
