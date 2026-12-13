import { defineConfig } from 'vitest/config';

// Workspace mode: `pnpm vitest` at the root runs every app and package as its own project.
// `pnpm test` runs each package's own `test` script through Turborepo.
export default defineConfig({
  test: {
    projects: ['apps/*', 'packages/*'],
  },
});
