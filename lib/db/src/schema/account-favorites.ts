import { jsonb, pgTable, text } from "drizzle-orm/pg-core";

// Separate from diary snapshots: older clients cannot overwrite favorites.
export const accountFavoritesTable = pgTable("macro_account_favorites", {
  userId: text("user_id").primaryKey(),
  entries: jsonb("entries").notNull().$type<Array<{
    key: string;
    revision: number;
    food: Record<string, unknown> | null;
  }>>().default([]),
});
