import { boolean, integer, pgTable, text } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const appContentTable = pgTable("macro_app_content", {
  id: integer("id").primaryKey(),
  revision: integer("revision").notNull(),
  enabled: boolean("enabled").notNull().default(false),
  title: text("title").notNull().default(""),
  message: text("message").notNull().default(""),
  playPromoCode: text("play_promo_code").notNull().default(""),
});
export const insertAppContentSchema = createInsertSchema(appContentTable);
export type InsertAppContent = z.infer<typeof insertAppContentSchema>;
export type AppContent = typeof appContentTable.$inferSelect;
