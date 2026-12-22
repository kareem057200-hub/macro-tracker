import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
await build({
  entryPoints: ['tests/exercise-assistant.test.ts'], bundle: true, platform: 'node',
  format: 'cjs', outfile: '/tmp/macro-exercise-assistant-test.cjs',
  alias: { '@workspace/integrations-openai-ai-server': './tests/fixtures/exercise-assistant-ai.ts' },
  plugins: [{
    name: 'test-only-access',
    setup(build) {
      build.onResolve({ filter: /^\.\.\/lib\/subscriptions$/ }, () => ({
        path: fileURLToPath(new URL('./fixtures/exercise-assistant-access.ts', import.meta.url)),
      }));
    },
  }],
});
