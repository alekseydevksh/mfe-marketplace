import { defineMfeConfig } from '@mp/config/rsbuild';
import { defineConfig, mergeRsbuildConfig } from '@rsbuild/core';

// Host: no `exposes` and no static `remotes`. Remotes come from `public/remotes.json` at runtime
// (design.md 3.4).
export default defineConfig(
  mergeRsbuildConfig(defineMfeConfig({ name: 'shell', port: 3000 }), {
    html: { title: 'Marketplace' },
    source: { entry: { index: './src/index.ts' } },
    // Deep links such as /catalog/42 must return index.html (shell spec, Routing).
    server: { historyApiFallback: true },
  }),
);
