import { index, integer, numeric, pgTable, serial, text, timestamp, varchar } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const aiUsageEventsTable = pgTable("macro_ai_usage_events", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  feature: varchar("feature", { length: 48 }).notNull(),
  model: varchar("model", { length: 80 }).notNull(),
  inputTokens: integer("input_tokens").notNull().default(0),
  outputTokens: integer("output_tokens").notNull().default(0),
  cachedInputTokens: integer("cached_input_tokens").notNull().default(0),
  audioInputTokens: integer("audio_input_tokens").notNull().default(0),
  audioOutputTokens: integer("audio_output_tokens").notNull().default(0),
  audioDurationSeconds: numeric("audio_duration_seconds", { precision: 12, scale: 3, mode: "number" }),
  estimatedCostUsd: numeric("estimated_cost_usd", { precision: 16, scale: 8, mode: "number" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("macro_ai_usage_user_created_idx").on(table.userId, table.createdAt),
]);

export const insertAiUsageEventSchema = createInsertSchema(aiUsageEventsTable);
export type InsertAiUsageEvent = z.infer<typeof insertAiUsageEventSchema>;
export type AiUsageEvent = typeof aiUsageEventsTable.$inferSelect;
