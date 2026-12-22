import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const root = process.cwd();
const testEnv = {
  PATH: process.env.PATH,
  HOME: process.env.HOME,
  CI: 'true',
  NODE_ENV: 'test',
  MACROS_WORKSPACE_ROOT: root,
  DATABASE_URL: 'postgresql://test:test@127.0.0.1:5432/macros_ci_test',
  SESSION_SECRET: 'ci-only-placeholder-secret',
};

function run(command, args, label) {
  console.log(`\n--- ${label} ---`);
  const result = spawnSync(command, args, {
    cwd: root,
    env: testEnv,
    stdio: 'inherit',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`${label} failed with exit code ${result.status ?? 'unknown'}`);
  }
}

run('pnpm', ['run', 'typecheck:libs'], 'shared package typecheck');
for (const workspace of [
  '@workspace/api-server',
  '@workspace/macro-admin',
  '@workspace/macro-tracker',
]) {
  run('pnpm', ['--filter', workspace, 'run', 'typecheck'], `${workspace} typecheck`);
}

const mobileDir = join(root, 'artifacts/macro-tracker');
const tsxMobileTests = [
  'tests/food-catalog.test.mjs',
  'tests/saudi-market-products.test.mjs',
  'tests/food-search-normalization.test.mjs',
  'tests/exercise-library.test.mjs',
  'tests/diary-store.test.mjs',
  'tests/recipes.test.mjs',
  'tests/meal-draft.test.mjs',
  'tests/saudi-dishes.test.mjs',
];
run('pnpm', ['--filter', '@workspace/macro-tracker', 'run', 'test'], 'mobile TypeScript-backed tests via tsx');

const bundledNames = new Set(tsxMobileTests.map((file) => file.split('/').at(-1)));
const mobileTests = readdirSync(join(mobileDir, 'tests'))
  .filter((file) => /\.(test\.mjs|test\.cjs)$/.test(file) && !bundledNames.has(file))
  .map((file) => join(mobileDir, 'tests', file));
run('node', ['--test', ...mobileTests], 'mobile JavaScript tests');

const apiTestScripts = [
  'test:reference-nutrition',
  'test:branded-food-search',
  'test:favorites',
  'test:account-sync-cache',
  'test:subscription-entitlements',
  'test:food-nutrition',
  'test:food-transcription',
  'test:admin-user-data',
  'test:rate-limit',
  'test:positive-cache',
  'test:request-language',
  'test:app-feedback',
  'test:ai-recipe',
];
for (const script of apiTestScripts) {
  run('pnpm', ['--filter', '@workspace/api-server', 'run', script], `API ${script}`);
}

console.log('\nCI-safe typecheck and test suite passed.');
