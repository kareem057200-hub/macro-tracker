import { lt, sql } from 'drizzle-orm';
import { barcodeRateLimitsTable, db } from '@workspace/db';
import type { BarcodeRateLimitStore } from './barcode-rate-limit';

export const persistentRateLimitStore: BarcodeRateLimitStore = {
  increment: async (clientKey, windowStart, maxHits) => {
    const [record] = await db.insert(barcodeRateLimitsTable)
      .values({ clientKey, windowStart, hits: 1 })
      .onConflictDoUpdate({
        target: [barcodeRateLimitsTable.clientKey, barcodeRateLimitsTable.windowStart],
        set: { hits: sql`LEAST(${barcodeRateLimitsTable.hits} + 1, ${maxHits})` },
      })
      .returning({ hits: barcodeRateLimitsTable.hits });
    if (!record) throw new Error('Rate-limit counter was not returned');
    return record.hits;
  },
  prune: async (olderThan) => {
    await db.delete(barcodeRateLimitsTable)
      .where(lt(barcodeRateLimitsTable.windowStart, olderThan));
  },
};
