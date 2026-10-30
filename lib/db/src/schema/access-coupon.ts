import { boolean, integer, pgTable, timestamp, varchar } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const accessCouponSettingsTable = pgTable("macro_access_coupon_settings", {
  id: integer("id").primaryKey(),
  revision: integer("revision").notNull(),
  enabled: boolean("enabled").notNull().default(false),
  code: varchar("code", { length: 32 }).notNull().default(""),
  durationDays: integer("duration_days").notNull().default(30),
  maxRedemptions: integer("max_redemptions").notNull().default(100),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertAccessCouponSettingsSchema = createInsertSchema(accessCouponSettingsTable);
export type InsertAccessCouponSettings = z.infer<typeof insertAccessCouponSettingsSchema>;
export type AccessCouponSettings = typeof accessCouponSettingsTable.$inferSelect;
