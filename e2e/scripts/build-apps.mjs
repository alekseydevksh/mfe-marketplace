#!/usr/bin/env node
// Builds the four apps for the e2e suite and copies each `dist/` to `e2e/.build/<name>`.
//
// What the e2e build needs that a plain `pnpm build` does not provide:
//  - every remote gets an absolute `PUBLIC_ASSET_PREFIX` with its own origin, because the shell
//    loads it from another origin (design.md section 7, item 11);
//  - mocks are on (`PUBLIC_ENABLE_MOCKS=true`), Sentry is off (no DSN), debug buttons are off;
//  - a second catalog build, version 9.9.9 on another port, is the "independently deployed"
//    catalog for the independent-deploy test.
// The copies keep the e2e output apart from `dist/`, so `pnpm build` (and the Turborepo cache)
// cannot overwrite what the tests serve.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';

import { NEXT_CATALOG, NEXT_CATALOG_VERSION, PORTS } from '../support/ports.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const out = path.resolve(import.meta.dirname, '../.build');

/** One production build of an app, then a copy of its `dist/` to `.build/<as>`. */
function build({ app, as = app, env }) {
  console.log(`[e2e:build] ${as}`);
  execFileSync('pnpm', ['--filter', `@mp/${app}`, 'run', 'build'], {
    cwd: root,
    stdio: 'inherit',
    env: {
      ...process.env,
      PUBLIC_ENABLE_MOCKS: 'true',
      PUBLIC_ENABLE_DEBUG: 'false',
      PUBLIC_SENTRY_DSN: '',
      PUBLIC_GIT_SHA: 'e2e',
      ...env,
    },
  });
  cpSync(path.join(root, 'apps', app, 'dist'), path.join(out, as), { recursive: true });
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

// The "next" catalog goes first: the regular catalog build below then leaves `apps/catalog/dist`
// in its normal e2e state.
build({
  app: 'catalog',
  as: NEXT_CATALOG,
  env: {
    PUBLIC_APP_VERSION: NEXT_CATALOG_VERSION,
    PUBLIC_ASSET_PREFIX: `http://localhost:${PORTS.catalogNext}/`,
  },
});
build({ app: 'catalog', env: { PUBLIC_ASSET_PREFIX: `http://localhost:${PORTS.catalog}/` } });
build({ app: 'header', env: { PUBLIC_ASSET_PREFIX: `http://localhost:${PORTS.header}/` } });
build({ app: 'cart', env: { PUBLIC_ASSET_PREFIX: `http://localhost:${PORTS.cart}/` } });
build({ app: 'shell', env: {} });

console.log(`[e2e:build] done, output in ${path.relative(root, out)}`);
