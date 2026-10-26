import { integer, pgTable, serial, text, timestamp, varchar } from "drizzle-orm/pg-core";
import { z } from "zod/v4";

export const notificationCampaignsTable = pgTable("macro_notification_campaigns", {
  id: serial("id").primaryKey(),
  title: varchar("title", { length: 120 }).notNull(),
  message: text("message").notNull(),
  totalRecipients: integer("total_recipients").notNull().default(0),
  acceptedCount: integer("accepted_count").notNull().default(0),
  failedCount: integer("failed_count").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertNotificationCampaignSchema = z.object({
  title: z.string().min(1).max(120),
  message: z.string().min(1).max(1000),
  totalRecipients: z.number().int().nonnegative(),
  acceptedCount: z.number().int().nonnegative(),
  failedCount: z.number().int().nonnegative(),
});

export type InsertNotificationCampaign = z.infer<typeof insertNotificationCampaignSchema>;
export type NotificationCampaign = typeof notificationCampaignsTable.$inferSelect;
