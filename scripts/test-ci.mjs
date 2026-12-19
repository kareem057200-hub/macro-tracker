import { mkdirSync, readdirSync, rmSync } from 'node:fs';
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
const bundledMobileTests = [
  'tests/food-catalog.test.mjs',
  'tests/exercise-library.test.mjs',
  'tests/diary-store.test.mjs',
  'tests/recipes.test.mjs',
];
const bundleDir = '/tmp/macro-mobile-ts-tests';
rmSync(bundleDir, { recursive: true, force: true });
mkdirSync(bundleDir, { recursive: true });
run('pnpm', [
  '--filter', '@workspace/api-server', 'exec', 'esbuild',
  ...bundledMobileTests.map((file) => join('..', 'macro-tracker', file)),
  '--bundle', '--platform=node', '--format=esm', '--out-extension:.js=.mjs',
  '--outbase=../macro-tracker/tests', `--outdir=${bundleDir}`,
], 'bundle mobile TypeScript-backed tests');
const bundledOutputs = readdirSync(bundleDir)
  .filter((file) => file.endsWith('.mjs'))
  .map((file) => join(bundleDir, file));
if (bundledOutputs.length !== bundledMobileTests.length) {
  throw new Error(`Expected ${bundledMobileTests.length} bundled test files, found ${bundledOutputs.length}`);
}
run('node', ['--test', ...bundledOutputs], 'mobile TypeScript-backed tests');

const bundledNames = new Set(bundledMobileTests.map((file) => file.split('/').at(-1)));
const mobileTests = readdirSync(join(mobileDir, 'tests'))
  .filter((file) => /\.(test\.mjs|test\.cjs)$/.test(file) && !bundledNames.has(file))
  .map((file) => join(mobileDir, 'tests', file));
run('node', ['--test', ...mobileTests], 'mobile JavaScript tests');

const apiTestScripts = [
  'test:reference-nutrition',
  'test:favorites',
  'test:account-sync-cache',
  'test:subscription-entitlements',
  'test:food-nutrition',
  'test:food-transcription',
  'test:admin-user-data',
  'test:rate-limit',
  'test:positive-cache',
  'test:request-language',
];
for (const script of apiTestScripts) {
  run('pnpm', ['--filter', '@workspace/api-server', 'run', script], `API ${script}`);
}

console.log('\nCI-safe typecheck and test suite passed.');
