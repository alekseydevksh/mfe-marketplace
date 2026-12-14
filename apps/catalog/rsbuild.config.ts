import { debugCrashExposes, defineMfeConfig } from '@mp/config/rsbuild';
import { defineConfig, mergeRsbuildConfig } from '@rsbuild/core';

// Vertical remote (design.md 3.2, 3.3): exposes `./Routes` and `./mocks` to the shell.
// Running alone, the app renders `src/standalone.tsx` with its own MSW worker and a memory router.
export default defineConfig(
  mergeRsbuildConfig(
    defineMfeConfig({
      name: 'catalog',
      port: 3002,
      exposes: {
        './Routes': './src/exposes/routes.tsx',
        './mocks': './src/exposes/mocks.ts',
        ...debugCrashExposes(),
      },
    }),
    {
      html: { title: 'Catalog (standalone)' },
      source: { entry: { index: './src/index.ts' } },
    },
  ),
);
