import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

await build({
  entryPoints: ['tests/food-nutrition.test.ts'],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  outfile: '/tmp/macro-food-nutrition-test.cjs',
  alias: {
    '@workspace/integrations-openai-ai-server': './tests/fixtures/food-nutrition-ai.ts',
    '@workspace/integrations-openai-ai-server/batch': './tests/fixtures/food-nutrition-batch.ts',
    '@replit/connectors-sdk': './tests/fixtures/product-web-connectors.ts',
    'react-native': './tests/fixtures/react-native-noop.ts',
  },
  plugins: [{
    name: 'test-only-entitlement',
    setup(build) {
      build.onResolve({ filter: /^\.\.\/lib\/subscriptions$/ }, () => ({
        path: fileURLToPath(new URL('./fixtures/food-nutrition-subscription.ts', import.meta.url)),
      }));
    },
  }],
});
