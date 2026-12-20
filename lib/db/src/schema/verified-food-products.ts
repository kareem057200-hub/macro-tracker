import { index, numeric, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

export const verifiedFoodProductsTable = pgTable('macro_verified_food_products', {
  id: text('id').primaryKey(),
  barcode: text('barcode'),
  normalizedKey: text('normalized_key').notNull().unique('macro_verified_food_products_key_key'),
  fallbackKey: text('fallback_key'),
  productName: text('product_name').notNull(),
  brand: text('brand').notNull().default(''),
  packageSize: text('package_size'),
  basis: text('basis').notNull(),
  calories: numeric('calories', { precision: 8, scale: 2, mode: 'number' }).notNull(),
  protein: numeric('protein', { precision: 8, scale: 2, mode: 'number' }).notNull(),
  carbs: numeric('carbs', { precision: 8, scale: 2, mode: 'number' }).notNull(),
  fat: numeric('fat', { precision: 8, scale: 2, mode: 'number' }).notNull(),
  fiber: numeric('fiber', { precision: 8, scale: 2, mode: 'number' }),
  sugar: numeric('sugar', { precision: 8, scale: 2, mode: 'number' }),
  sodium: numeric('sodium', { precision: 10, scale: 2, mode: 'number' }),
  potassium: numeric('potassium', { precision: 10, scale: 2, mode: 'number' }),
  sourceType: text('source_type').notNull(),
  sourceId: text('source_id'),
  sourceUrl: text('source_url'),
  confirmedAt: timestamp('confirmed_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('macro_verified_food_products_barcode_idx').on(table.barcode),
  index('macro_verified_food_products_fallback_idx').on(table.fallbackKey),
  index('macro_verified_food_products_name_brand_idx').on(table.productName, table.brand),
]);

export type VerifiedFoodProductRow = typeof verifiedFoodProductsTable.$inferSelect;
