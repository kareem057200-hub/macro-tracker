import { pool } from '@workspace/db';

// Additive and idempotent: native releases may call a newly published API
// before a separate manual schema-push step has run. Never alter existing data.
export async function ensureRecipeCollectionsTable() {
  await pool.query(`CREATE TABLE IF NOT EXISTS recipe_collections (
    code text PRIMARY KEY,
    owner_id text NOT NULL UNIQUE,
    title text NOT NULL,
    recipes jsonb NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
  )`);
}
