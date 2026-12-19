# ماكروز (Macros)

Arabic nutrition and macro tracker built with Expo, with a private web admin dashboard and a shared Express API.

## Run & Operate

- Install dependencies with `pnpm install --frozen-lockfile`.
- Start the existing managed workflows using Replit's Run controls; do not start duplicate servers from the shell:
  - `artifacts/api-server: API Server` — shared API, routed at `/api` (port 8080).
  - `artifacts/macro-tracker: expo` — mobile app and web preview at `/`, served through the Expo preview domain.
  - `artifacts/macro-admin: web` — private dashboard at `/macro-admin/`.
- Service ports and base paths come from the existing artifact configuration.
- For phone testing, open **Preview on your phone** and follow the Expo Go instructions.
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run test:ci` — shared library, API, admin, and mobile typechecks plus their tests with a dummy database URL; it does not connect to production data.
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required configuration:
  - `DATABASE_URL` — managed PostgreSQL connection.
  - `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` — provisioned Clerk authentication; the mobile dev command forwards the publishable key to Expo.
  - `SESSION_SECRET`, `ADMIN_DASHBOARD_PASSWORD` — private admin session signing and password. Store only in Secrets.
  - `AI_INTEGRATIONS_OPENAI_BASE_URL`, `AI_INTEGRATIONS_OPENAI_API_KEY` — provisioned Replit AI Integrations configuration. AI requests consume Replit credits.
- Initialize an empty development database with `pnpm --filter @workspace/db run push`. Review schema changes before applying them to a database with existing data; never use `push-force` as a default.
- Keep `lib/db/src/schema/` as the schema source of truth. Do not add custom production migration scripts or startup DDL for Replit-managed PostgreSQL; apply production schema changes through the supported Publish flow after review.
- Restart the API after changing secrets. Restart Expo if its bundled public configuration changes.

## Stack

- pnpm workspaces, Node.js, TypeScript 5.9
- Mobile: Expo Router + React Native
- Admin: React + Vite
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/macro-tracker/` — Expo application, routes in `app/`.
- `artifacts/macro-admin/` — admin dashboard.
- `artifacts/api-server/src/` — API startup, routes, authentication middleware.
- `lib/db/src/schema/` — database schema.
- `lib/api-spec/openapi.yaml` — API contract.
- `lib/api-client-react/`, `lib/api-zod/` — generated API clients and validators.
- `lib/integrations-openai-ai-server/` — shared AI integration.
- `artifacts/mockup-sandbox/` — existing design preview workspace, not required to run the product.

## Product

Food and barcode lookup, manual meal entry, diary and favorites, macro tracking, and AI nutrition/coaching tools. The private admin dashboard manages notification campaigns.

## Gotchas

- This imported workspace uses a fresh development database and Clerk user store; original accounts and production data were not imported.
- Keep authentication enabled. An unauthenticated preview verifies onboarding/login, not private screens.
- Web previews do not verify camera, push notification delivery, native OAuth handoff, or real purchases. Test those with an appropriately configured physical-device build.
- Existing RevenueCat identifiers/settings are retained from the import; live subscription ownership and purchase behavior still require verification before publishing.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
