import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

await build({
  entryPoints: ['tests/food-transcription.test.ts'],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  outfile: '/tmp/macro-food-transcription-test.cjs',
  alias: {
    '@workspace/integrations-openai-ai-server/audio': './tests/fixtures/food-transcription-audio.ts',
  },
  plugins: [{
    name: 'test-only-food-transcription-dependencies',
    setup(build) {
      build.onResolve({ filter: /^\.\.\/lib\/(subscriptions|ai-usage)$/ }, (args) => ({
        path: fileURLToPath(new URL(`./fixtures/food-transcription-${args.path.endsWith('subscriptions') ? 'subscription' : 'usage'}.ts`, import.meta.url)),
      }));
    },
  }],
});
