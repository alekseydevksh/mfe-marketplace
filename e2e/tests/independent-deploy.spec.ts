// The shell reads `remotes.json` at runtime, so a remote can change without rebuilding the shell
// (shell spec: Runtime remote registry, Build info page).
import type { Page } from '@playwright/test';

import { NEXT_CATALOG_VERSION, PORTS } from '../support/ports.mjs';
import { manifestUrl, overrideRemotes } from '../support/registry';
import { expect, PRODUCTS, test, waitForProducts } from '../support/test';

interface Row {
  app: string;
  version: string;
  builtAt: string;
}

/** The rows of the table on `/about`. */
async function readBuildInfo(page: Page): Promise<Row[]> {
  await page.goto('/about');
  const table = page.getByRole('table');
  await expect(table).toBeVisible();
  const rows = table.locator('tbody tr');
  await expect(rows).toHaveCount(4);
  return rows.evaluateAll((trs) =>
    trs.map((tr) => ({
      app: tr.querySelector('th')?.textContent ?? '',
      version: tr.querySelectorAll('td')[0]?.textContent ?? '',
      builtAt: tr.querySelector('time')?.getAttribute('datetime') ?? '',
    })),
  );
}

test('shell: Independent deploy is visible', async ({ browser }) => {
  // First, the normal registry: all four apps are listed with the same version.
  const baselineContext = await browser.newContext();
  const baseline = await readBuildInfo(await baselineContext.newPage());
  await baselineContext.close();
  expect(baseline.map((row) => row.app)).toEqual(['shell', 'header', 'catalog', 'cart']);
  expect(new Set(baseline.map((row) => row.version))).toEqual(new Set(['0.0.0']));

  // Then a registry that points the catalog to another build, served on another port. The shell is the same build.
  const context = await browser.newContext();
  await overrideRemotes(context, { catalog: manifestUrl(PORTS.catalogNext) });
  const page = await context.newPage();
  const next = await readBuildInfo(page);

  const byApp = (rows: Row[], app: string) => rows.find((row) => row.app === app);
  expect(byApp(next, 'catalog')?.version).toBe(NEXT_CATALOG_VERSION);
  expect(byApp(next, 'catalog')?.builtAt).not.toBe(byApp(baseline, 'catalog')?.builtAt);
  for (const app of ['shell', 'header', 'cart']) {
    expect(byApp(next, app), app).toEqual(byApp(baseline, app));
  }

  // The new catalog is what the user gets.
  await page.goto('/catalog');
  await waitForProducts(page);
  await expect(page.getByRole('link', { name: PRODUCTS.lamp.title })).toBeVisible();
  await context.close();
});

test('shell: Changing a remote URL', async ({ context, page }) => {
  await overrideRemotes(context, { catalog: manifestUrl(PORTS.catalogNext) });
  const requested: string[] = [];
  page.on('request', (request) => requested.push(request.url()));

  await page.goto('/catalog');
  await waitForProducts(page);
  const from = (port: number) =>
    requested.some((url) => url.startsWith(`http://localhost:${String(port)}/`));
  expect(from(PORTS.catalogNext)).toBe(true);
  expect(from(PORTS.catalog)).toBe(false);
});
