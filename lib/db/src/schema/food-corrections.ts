import { jsonb, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

export type FoodCorrectionValues = { calories: number; protein: number; carbs: number; fat: number };

export const foodCorrectionsTable = pgTable('macro_food_corrections', {
  id: text('id').primaryKey(),
  productName: text('product_name').notNull(),
  brand: text('brand').notNull().default(''),
  barcode: text('barcode'),
  packageSize: text('package_size'),
  basis: text('basis').notNull(),
  oldValues: jsonb('old_values').$type<FoodCorrectionValues | null>(),
  newValues: jsonb('new_values').notNull().$type<FoodCorrectionValues>(),
  status: text('status').notNull().default('pending'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
});
