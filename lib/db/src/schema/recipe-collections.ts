import { pgTable, text, jsonb, timestamp } from 'drizzle-orm/pg-core';
import { createInsertSchema } from 'drizzle-zod';

export const recipeCollectionsTable = pgTable('recipe_collections', {
  code: text('code').primaryKey(),
  ownerId: text('owner_id').notNull().unique('recipe_collections_owner_id_key'),
  title: text('title').notNull(),
  recipes: jsonb('recipes').notNull().$type<Record<string, unknown>[]>(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
export const insertRecipeCollectionSchema = createInsertSchema(recipeCollectionsTable);
export type RecipeCollectionRow = typeof recipeCollectionsTable.$inferSelect;
