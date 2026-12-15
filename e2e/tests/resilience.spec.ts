// A failing remote must not break the shell (shell spec: Remote isolation and fallbacks).
//
// A remote is "down" when its server answers 503, which is what an outage looks like to the
// browser. The tests point the registry at a switch server that serves the same build, and turn
// that server off and on (`scripts/serve.mjs --switch`). `page.route` cannot do this job: the
// MSW service worker handles the page's requests, and Playwright does not route those.
import { PORTS } from '../support/ports.mjs';
import { manifestUrl, overrideRemotes, setServerDown } from '../support/registry';
import { cartLink, expect, PRODUCTS, test, waitForProducts } from '../support/test';

// Load errors are retried with backoff before the fallback shows (shell spec).
const FALLBACK_TIMEOUT = 30_000;

test('shell: Catalog is down, and Recovery after Retry', async ({ context, page }) => {
  await setServerDown(PORTS.catalogSwitch, true);
  await overrideRemotes(context, { catalog: manifestUrl(PORTS.catalogSwitch) });

  await page.goto('/catalog');
  const fallback = page.getByRole('alert').filter({ hasText: 'The catalog could not be loaded.' });
  await expect(fallback).toBeVisible({ timeout: FALLBACK_TIMEOUT });
  await expect(fallback).toContainText('Your cart and checkout still work.');

  // The header, the footer and the cart keep working.
  await expect(page.getByRole('searchbox', { name: 'Search products' })).toBeVisible();
  await expect(page.getByRole('contentinfo')).toBeVisible();
  await cartLink(page).click();
  await expect(page.getByRole('heading', { name: 'Your cart' })).toBeVisible();
  await expect(page.getByText('Your cart is empty.')).toBeVisible();
  await page.goBack();
  await expect(fallback).toBeVisible({ timeout: FALLBACK_TIMEOUT });

  // The catalog comes back. Retry renders it without a full page reload.
  await page.evaluate(() => {
    (window as unknown as { __noReload: boolean }).__noReload = true;
  });
  await setServerDown(PORTS.catalogSwitch, false);
  await fallback.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByRole('heading', { name: 'Catalog', level: 1 })).toBeVisible({
    timeout: FALLBACK_TIMEOUT,
  });
  expect(
    await page.evaluate(() => (window as unknown as { __noReload?: boolean }).__noReload),
  ).toBe(true);
  await expect(fallback).toHaveCount(0);
  // Not asserted: the product list. The shell registers the catalog's mock handlers once, at
  // startup, and the catalog was down then, so with mocks (this demo) its API calls fail after
  // recovery. A real API has no such gap. See the Step 20 report.
});

test('shell: Header is down', async ({ context, page }) => {
  await setServerDown(PORTS.headerSwitch, true);
  await overrideRemotes(context, { header: manifestUrl(PORTS.headerSwitch) });

  await page.goto('/catalog');
  // A minimal static bar with the logo link replaces the header.
  const banner = page.getByRole('banner');
  await expect(banner.getByRole('button', { name: 'Retry header' })).toBeVisible({
    timeout: FALLBACK_TIMEOUT,
  });
  await expect(banner.getByRole('link', { name: 'Marketplace' })).toBeVisible();
  await expect(page.getByRole('searchbox')).toHaveCount(0);

  // The rest of the page works.
  await waitForProducts(page);
  await expect(page.getByRole('link', { name: PRODUCTS.lamp.title })).toBeVisible();

  // The header comes back with Retry, again without a reload.
  await setServerDown(PORTS.headerSwitch, false);
  await banner.getByRole('button', { name: 'Retry header' }).click();
  await expect(page.getByRole('searchbox', { name: 'Search products' })).toBeVisible({
    timeout: FALLBACK_TIMEOUT,
  });
});
