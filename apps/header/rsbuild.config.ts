import { debugCrashExposes, defineMfeConfig } from '@mp/config/rsbuild';
import { defineConfig, mergeRsbuildConfig } from '@rsbuild/core';

// Horizontal remote (design.md 3.2, 3.3): exposes `./Header` to the shell. Running alone,
// the app renders `src/standalone.tsx` in a bare page with a memory router.
export default defineConfig(
  mergeRsbuildConfig(
    defineMfeConfig({
      name: 'header',
      port: 3001,
      exposes: { './Header': './src/exposes/header.tsx', ...debugCrashExposes() },
    }),
    {
      html: { title: 'Header (standalone)' },
      source: { entry: { index: './src/index.ts' } },
    },
  ),
);
