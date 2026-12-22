import { index, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const adminSessionsTable = pgTable("macro_admin_sessions", {
  sessionId: text("session_id").primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("macro_admin_sessions_expires_idx").on(table.expiresAt),
]);
