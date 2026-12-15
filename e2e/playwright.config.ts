import { defineConfig, devices } from '@playwright/test';

import { NEXT_CATALOG, PORTS } from './support/ports.mjs';

/** Serves one e2e build and waits until `readyPath` answers. */
function server(name: string, port: number, readyPath: string, extra = '') {
  return {
    command: `node scripts/serve.mjs ${name} ${String(port)} ${extra}`.trim(),
    url: `http://localhost:${String(port)}${readyPath}`,
    // A leftover dev server on the same port would serve the wrong build: fail loudly instead.
    reuseExistingServer: false,
    timeout: 30_000,
  };
}

// Production builds of all four apps on their normal ports, plus a second catalog build.
// Run `pnpm e2e:build` first. See docs/ci.md.
export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${String(PORTS.shell)}`,
    trace: 'retain-on-failure',
    // The mock API answers after 300 to 600 ms, so give the UI room.
    actionTimeout: 10_000,
  },
  expect: { timeout: 10_000 },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    server('shell', PORTS.shell, '/', '--spa'),
    server('header', PORTS.header, '/mf-manifest.json'),
    server('catalog', PORTS.catalog, '/mf-manifest.json'),
    server('cart', PORTS.cart, '/mf-manifest.json'),
    server(NEXT_CATALOG, PORTS.catalogNext, '/mf-manifest.json'),
    server('header', PORTS.headerSwitch, '/mf-manifest.json', '--switch'),
    server('catalog', PORTS.catalogSwitch, '/mf-manifest.json', '--switch'),
  ],
});
