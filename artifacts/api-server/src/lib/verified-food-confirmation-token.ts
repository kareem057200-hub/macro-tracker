import { createHmac, timingSafeEqual } from 'node:crypto';
import type { VerifiedFoodProductConfirmation } from './verified-food-products';

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

export type SignedFoodConfirmation = VerifiedFoodProductConfirmation & {
  confirmationToken: string;
};

function confirmationData(input: VerifiedFoodProductConfirmation) {
  return {
    productName: input.productName.trim().slice(0, 120),
    brand: input.brand.trim().slice(0, 120),
    barcode: input.barcode,
    packageSize: input.packageSize?.trim().slice(0, 80),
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
    sourceId: input.sourceId?.trim().slice(0, 300),
    sourceUrl: input.sourceUrl?.trim().slice(0, 2000),
  };
}

function sign(payload: string, secret: string) {
  return createHmac('sha256', secret).update(payload).digest('base64url');
}

export function createFoodConfirmationToken(input: VerifiedFoodProductConfirmation): string | undefined {
  const secret = process.env.SESSION_SECRET;
  if (!secret) return undefined;
  const body = Buffer.from(JSON.stringify({
    expiresAt: Date.now() + TOKEN_TTL_MS,
    data: confirmationData(input),
  })).toString('base64url');
  return `${body}.${sign(body, secret)}`;
}

export function verifyFoodConfirmationToken(
  token: unknown,
  input: VerifiedFoodProductConfirmation,
): boolean {
  if (typeof token !== 'string' || token.length > 6000) return false;
  const secret = process.env.SESSION_SECRET;
  if (!secret) return false;
  const [body, signature, extra] = token.split('.');
  if (!body || !signature || extra !== undefined) return false;
  const expected = Buffer.from(sign(body, secret));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return false;
  try {
    const payload: unknown = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!payload || typeof payload !== 'object') return false;
    const parsed = payload as { expiresAt?: unknown; data?: unknown };
    if (typeof parsed.expiresAt !== 'number' || parsed.expiresAt < Date.now()) return false;
    return JSON.stringify(parsed.data) === JSON.stringify(confirmationData(input));
  } catch {
    return false;
  }
}
