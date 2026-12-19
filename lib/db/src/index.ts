import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema";

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

export const pool = new Pool({ connectionString: process.env.DATABASE_URL });
pool.on("error", (error: Error & { code?: string }) => {
  console.error("[database pool] idle client error", {
    name: error.name,
    code: typeof error.code === "string" ? error.code : undefined,
  });
});
export const db = drizzle(pool, { schema });

export * from "./schema";
