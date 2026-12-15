// Catalog, header search and shell routing, in a real browser against production builds.
// Scenario names are in the test titles: "<spec>: <scenario>".
import type { Page } from '@playwright/test';

import { expect, PRODUCTS, test, toCents, waitForProducts } from '../support/test';

/** The product cards. Out-of-stock cards have no "Add ... to cart" button, so count the articles. */
const cards = (page: Page) => page.getByRole('article');

test.describe('shell routing', () => {
  test('shell: Root redirect', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/catalog$/);
    await waitForProducts(page);
    await expect(cards(page)).toHaveCount(12);
  });

  test('shell: Unknown path', async ({ page }) => {
    await page.goto('/does-not-exist');
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
    // Inside the normal layout: the header remote and the shell footer are there.
    await expect(page.getByRole('link', { name: 'Marketplace' })).toBeVisible();
    await expect(page.getByRole('contentinfo')).toBeVisible();
  });

  test('shell: Skip link', async ({ page }) => {
    await page.goto('/catalog');
    await waitForProducts(page);
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to content' });
    await expect(skip).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();
  });

  test('shell: Focus after navigation', async ({ page }) => {
    await page.goto('/catalog');
    await waitForProducts(page);
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: /^Cart/ })
      .click();
    await expect(page.getByRole('heading', { name: 'Your cart' })).toBeFocused();
  });

  test('mock-api: One worker', async ({ page }) => {
    await page.goto('/catalog');
    await waitForProducts(page);
    // Only the shell's worker answers: one registration for the shell origin, none for the remotes.
    const scopes = await page.evaluate(async () =>
      (await navigator.serviceWorker.getRegistrations()).map((registration) => registration.scope),
    );
    expect(scopes).toEqual(['http://localhost:3000/']);
  });
});

test.describe('product list', () => {
  test('catalog: First page', async ({ page }) => {
    await page.goto('/catalog');
    await waitForProducts(page);
    await expect(cards(page)).toHaveCount(12);
    await expect(page.getByRole('status').filter({ hasText: '24 products' })).toBeVisible();
    await expect(page.getByText('Page 1 of 2')).toBeVisible();
  });

  test('catalog: Counts', async ({ page }) => {
    await page.goto('/catalog');
    const categories = page.getByRole('group', { name: 'Categories' });
    await expect(categories.getByRole('button', { name: /^All \(24\)/ })).toBeVisible();
    for (const name of ['Electronics', 'Home', 'Books', 'Outdoor']) {
      await expect(
        categories.getByRole('button', { name: new RegExp(`^${name} \\(6\\)`) }),
      ).toBeVisible();
    }
  });

  test('catalog: Shareable link', async ({ page }) => {
    await page.goto('/catalog?sort=price-asc&page=2');
    await expect(page.getByText('Page 2 of 2')).toBeVisible();
    await expect(cards(page)).toHaveCount(12);
    const prices = await page
      .locator('article')
      .locator('span', { hasText: /^\$[\d,]+\.\d{2}$/ })
      .allTextContents();
    const cents = prices.map(toCents);
    expect(cents).toHaveLength(12);
    expect(cents).toEqual([...cents].sort((a, b) => a - b));
    // Page 2 of the ascending list starts above everything on page 1 (the cheapest item is 18.00).
    expect(Math.min(...cents)).toBeGreaterThan(1800);
    await expect(page.getByLabel('Sort by')).toHaveValue('price-asc');
  });

  test('catalog: Filter resets page', async ({ page }) => {
    await page.goto('/catalog?page=2');
    await expect(page.getByText('Page 2 of 2')).toBeVisible();
    await page
      .getByRole('group', { name: 'Categories' })
      .getByRole('button', { name: /^Books/ })
      .click();
    await expect(page).toHaveURL(/category=Books/);
    expect(new URL(page.url()).searchParams.get('page') ?? '1').toBe('1');
    await expect(cards(page)).toHaveCount(6);
  });

  test('header: Search', async ({ page }) => {
    await page.goto('/catalog');
    await waitForProducts(page);
    await page.getByRole('searchbox', { name: 'Search products' }).fill('lamp');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/catalog\?q=lamp$/);
    await expect(page.getByRole('link', { name: PRODUCTS.lamp.title })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Ceramic Table Lamp' })).toBeVisible();
    await expect(page.getByRole('link', { name: PRODUCTS.mouse.title })).toHaveCount(0);
    await expect(page.getByRole('status').filter({ hasText: 'matching “lamp”' })).toBeVisible();
  });

  test('header: Prefill', async ({ page }) => {
    await page.goto('/catalog?q=lamp');
    await expect(page.getByRole('searchbox', { name: 'Search products' })).toHaveValue('lamp');
  });

  test('catalog: Back button restores the previous state', async ({ page }) => {
    await page.goto('/catalog');
    await waitForProducts(page);
    await page
      .getByRole('group', { name: 'Categories' })
      .getByRole('button', { name: /^Books/ })
      .click();
    await expect(page).toHaveURL(/category=Books/);
    await page.getByLabel('Sort by').selectOption('price-desc');
    await expect(page).toHaveURL(/sort=price-desc/);

    await page.goBack();
    await expect(page).toHaveURL(/category=Books/);
    await expect(page).not.toHaveURL(/sort=/);
    await expect(page.getByLabel('Sort by')).toHaveValue('relevance');

    await page.goBack();
    await expect(page).not.toHaveURL(/category=/);
    await expect(page.getByRole('status').filter({ hasText: '24 products' })).toBeVisible();
  });

  test('catalog: Empty results', async ({ page }) => {
    await page.goto('/catalog?q=zzzz-no-match');
    await expect(page.getByText('No products match your search.')).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(page).toHaveURL(/\/catalog$/);
    await waitForProducts(page);
  });

  test('catalog: API error', async ({ page }) => {
    await page.goto('/catalog');
    await waitForProducts(page);
    // Fail every API call, then ask for a list that is not cached yet.
    await page.evaluate(() => localStorage.setItem('mp:mock', 'error'));
    await page.goto('/catalog?q=lamp');
    await expect(
      page.getByRole('alert').filter({ hasText: 'Could not load products.' }),
    ).toBeVisible();
    await page.evaluate(() => localStorage.removeItem('mp:mock'));
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(page.getByRole('link', { name: PRODUCTS.lamp.title })).toBeVisible();
  });
});

test.describe('product detail', () => {
  test('header: Nested route', async ({ page }) => {
    await page.goto(`/catalog/${PRODUCTS.lamp.id}`);
    await expect(page.getByRole('heading', { name: PRODUCTS.lamp.title })).toBeVisible();
    await expect(
      page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Catalog' }),
    ).toHaveAttribute('aria-current', 'page');
  });

  test('catalog: Out of stock', async ({ page }) => {
    await page.goto(`/catalog/${PRODUCTS.outOfStock.id}`);
    await expect(page.getByRole('heading', { name: PRODUCTS.outOfStock.title })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add to cart' })).toBeDisabled();
    await expect(page.getByText('Out of stock')).toBeVisible();
  });

  test('catalog: Unknown product', async ({ page }) => {
    await page.goto('/catalog/unknown-id');
    await expect(page.getByRole('heading', { name: 'Product not found' })).toBeVisible();
    await page.getByRole('link', { name: 'Back to results' }).click();
    await expect(page).toHaveURL(/\/catalog\/?$/);
    await waitForProducts(page);
  });

  test('catalog: Back to results keeps the search params', async ({ page }) => {
    await page.goto('/catalog?category=Books&sort=price-asc');
    await waitForProducts(page);
    await page.getByRole('link', { name: 'Micro Frontends in Practice' }).click();
    await expect(page.getByRole('heading', { name: 'Micro Frontends in Practice' })).toBeVisible();
    await page.getByRole('link', { name: 'Back to results' }).click();
    await expect(page).toHaveURL(/category=Books/);
    await expect(page).toHaveURL(/sort=price-asc/);
  });
});
