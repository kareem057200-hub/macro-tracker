import { jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const accountSyncTable = pgTable("macro_account_sync", {
  userId: text("user_id").primaryKey(),
  snapshot: jsonb("snapshot").notNull().$type<Record<string, unknown>>(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type AccountSyncRecord = typeof accountSyncTable.$inferSelect;
