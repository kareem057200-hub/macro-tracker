import { index, integer, pgTable, serial, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const accessGrantsTable = pgTable("macro_access_grants", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  source: varchar("source", { length: 16 }).notNull(),
  sourceRef: text("source_ref").notNull(),
  durationDays: integer("duration_days").notNull(),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  status: varchar("status", { length: 16 }).notNull().default("pending"),
  reason: text("reason"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("macro_access_grants_source_ref_user_unique").on(table.source, table.sourceRef, table.userId),
  index("macro_access_grants_user_source_id_idx").on(table.userId, table.source, table.id),
  index("macro_access_grants_user_status_expires_idx").on(table.userId, table.status, table.expiresAt),
]);

export const insertAccessGrantSchema = createInsertSchema(accessGrantsTable);
export type InsertAccessGrant = z.infer<typeof insertAccessGrantSchema>;
export type AccessGrant = typeof accessGrantsTable.$inferSelect;
