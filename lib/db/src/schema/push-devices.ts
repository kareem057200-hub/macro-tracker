import { pgTable, serial, text, timestamp, varchar } from "drizzle-orm/pg-core";
import { z } from "zod/v4";

export const pushDevicesTable = pgTable("macro_push_devices", {
  id: serial("id").primaryKey(),
  token: text("token").notNull().unique(),
  userId: text("user_id"),
  platform: varchar("platform", { length: 16 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertPushDeviceSchema = z.object({
  token: z.string().min(20).max(512),
  platform: z.enum(["ios", "android"]),
});

export type InsertPushDevice = z.infer<typeof insertPushDeviceSchema>;
export type PushDevice = typeof pushDevicesTable.$inferSelect;
