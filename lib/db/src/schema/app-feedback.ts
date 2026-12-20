import { pgTable, serial, text, timestamp, varchar } from "drizzle-orm/pg-core";
import { z } from "zod/v4";

export const appFeedbackTable = pgTable("app_feedback", {
  id: serial("id").primaryKey(),
  message: text("message").notNull(),
  platform: varchar("platform", { length: 10 }).notNull(),
  appVersion: varchar("app_version", { length: 40 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertAppFeedbackSchema = z.object({
  message: z.string().trim().min(1).max(1200),
  platform: z.enum(["android", "ios"]),
  appVersion: z.string().trim().min(1).max(40),
});

export type InsertAppFeedback = z.infer<typeof insertAppFeedbackSchema>;
export type AppFeedback = typeof appFeedbackTable.$inferSelect;
