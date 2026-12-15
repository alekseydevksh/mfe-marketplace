// Checkout against the mock order endpoint (cart spec: Checkout, Confirmation).
import type { Page } from '@playwright/test';

import {
  addFromList,
  cartLink,
  expect,
  PRODUCTS,
  setMockMode,
  test,
  waitForProducts,
} from '../support/test';

/** One lamp in the cart, then the checkout form. */
async function startCheckout(page: Page): Promise<void> {
  await page.goto('/catalog');
  await waitForProducts(page);
  await addFromList(page, PRODUCTS.lamp.title, { label: 'Cart, 1 item' });
  await cartLink(page).click();
  await page.getByRole('button', { name: 'Checkout' }).click();
  await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible();
}

async function fillForm(page: Page, email = 'ada@example.com'): Promise<void> {
  await page.getByLabel('Full name').fill('Ada Lovelace');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Shipping address').fill('12 Analytical Way, London');
}

/** How many requests for the order endpoint the page has made (service worker answers show up here too). */
function orderRequests(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      performance.getEntriesByType('resource').filter((entry) => entry.name.includes('/api/orders'))
        .length,
  );
}

test('cart: Checkout with an empty cart goes back to the cart', async ({ page }) => {
  await page.goto('/cart/checkout');
  await expect(page).toHaveURL(/\/cart$/);
  await expect(page.getByText('Your cart is empty.')).toBeVisible();
});

test('cart: Validation', async ({ page }) => {
  await startCheckout(page);
  await fillForm(page, 'not-an-email');
  await page.getByRole('button', { name: 'Place order' }).click();

  const email = page.getByLabel('Email');
  await expect(email).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByRole('alert').filter({ hasText: /email/i })).toBeVisible();
  await expect(email).toBeFocused();
  expect(await orderRequests(page)).toBe(0);
  await expect(page).toHaveURL(/\/cart\/checkout$/);
});

test('cart: API failure', async ({ page }) => {
  await startCheckout(page);
  await fillForm(page);
  await setMockMode(page, 'error');
  await page.getByRole('button', { name: 'Place order' }).click();

  await expect(
    page.getByText('We could not place your order. Your cart is unchanged.'),
  ).toBeVisible();
  await expect(cartLink(page)).toHaveAccessibleName('Cart, 1 item');

  // Retry once the API works again.
  await setMockMode(page, null);
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByRole('heading', { name: 'Thank you for your order' })).toBeVisible();
});

test('cart: Success', async ({ page }) => {
  await startCheckout(page);
  await fillForm(page);
  await page.getByRole('button', { name: 'Place order' }).click();

  await expect(page.getByRole('heading', { name: 'Thank you for your order' })).toBeVisible();
  await expect(page).toHaveURL(/\/cart\/confirmation\/.+/);
  const orderId = decodeURIComponent(new URL(page.url()).pathname.split('/').pop() ?? '');
  expect(orderId).not.toBe('');
  await expect(page.getByText(`Order number: ${orderId}`)).toBeVisible();
  await expect(page.getByText('Total paid: $56.50')).toBeVisible();
  await expect(page.getByText(`Order ${orderId} placed. Thank you!`)).toBeVisible();

  // The cart is cleared and the badge is hidden.
  await expect(cartLink(page)).toHaveAccessibleName('Cart');
  await cartLink(page).click();
  await expect(page.getByText('Your cart is empty.')).toBeVisible();
});

test('cart: Confirmation after a reload degrades gracefully', async ({ page }) => {
  await startCheckout(page);
  await fillForm(page);
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('heading', { name: 'Thank you for your order' })).toBeVisible();

  // A new tab has no memory of the order total, but the id is in the URL.
  const url = page.url();
  const other = await page.context().newPage();
  await other.goto(url);
  await expect(other.getByRole('heading', { name: 'Thank you for your order' })).toBeVisible();
  await expect(other.getByText('your order was placed')).toBeVisible();
});
