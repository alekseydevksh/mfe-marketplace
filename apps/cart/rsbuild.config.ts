import { debugCrashExposes, defineMfeConfig } from '@mp/config/rsbuild';
import { defineConfig, mergeRsbuildConfig } from '@rsbuild/core';

// Vertical remote with a headless service (design.md D11, 3.3): exposes `./Routes`,
// `./CartService` and `./mocks`. Running alone, it renders `src/standalone.tsx`.
export default defineConfig(
  mergeRsbuildConfig(
    defineMfeConfig({
      name: 'cart',
      port: 3003,
      exposes: {
        './Routes': './src/exposes/routes.tsx',
        './CartService': './src/exposes/cart-service.ts',
        './CartStore': './src/exposes/cart-store.ts',
        './mocks': './src/exposes/mocks.ts',
        ...debugCrashExposes(),
      },
    }),
    {
      html: { title: 'Cart (standalone)' },
      source: { entry: { index: './src/index.ts' } },
    },
  ),
);
