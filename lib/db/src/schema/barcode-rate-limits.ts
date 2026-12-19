import { index, integer, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";

export const barcodeRateLimitsTable = pgTable("macro_barcode_rate_limits", {
  clientKey: text("client_key").notNull(),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
  hits: integer("hits").notNull().default(0),
}, (table) => [
  primaryKey({ columns: [table.clientKey, table.windowStart] }),
  index("macro_barcode_rate_limits_window_idx").on(table.windowStart),
]);
