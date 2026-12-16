// The optional session stub: the shell owns the session, the header and the cart only use events.
import type { Page } from '@playwright/test';

import { addFromList, cartLink, expect, PRODUCTS, test, waitForProducts } from '../support/test';

const DEMO_NAME = 'Demo Shopper';

function header(page: Page) {
  return page.getByRole('banner');
}

test('header: Sign in', async ({ page }) => {
  await page.goto('/catalog');
  await waitForProducts(page);
  await expect(header(page).getByRole('button', { name: 'Sign out' })).toHaveCount(0);

  await header(page).getByRole('button', { name: 'Sign in' }).click();

  await expect(header(page).getByText(DEMO_NAME)).toBeVisible();
  await expect(header(page).getByRole('button', { name: 'Sign out' })).toBeVisible();
  await expect(header(page).getByRole('button', { name: 'Sign in' })).toHaveCount(0);
});

test('header: Sign out', async ({ page }) => {
  await page.goto('/catalog');
  await header(page).getByRole('button', { name: 'Sign in' }).click();
  await expect(header(page).getByText(DEMO_NAME)).toBeVisible();

  await header(page).getByRole('button', { name: 'Sign out' }).click();

  await expect(header(page).getByRole('button', { name: 'Sign in' })).toBeVisible();
  await expect(header(page).getByText(DEMO_NAME)).toHaveCount(0);
});

test('shell: Session after reload', async ({ page }) => {
  await page.goto('/catalog');
  await header(page).getByRole('button', { name: 'Sign in' }).click();
  await expect(header(page).getByText(DEMO_NAME)).toBeVisible();

  await page.reload();

  // The header loads after the shell started: it asks for the state and gets the stored user.
  await expect(header(page).getByText(DEMO_NAME)).toBeVisible();
});

test('shell: Session ends with the tab', async ({ context, page }) => {
  await page.goto('/catalog');
  await header(page).getByRole('button', { name: 'Sign in' }).click();
  await expect(header(page).getByText(DEMO_NAME)).toBeVisible();

  const other = await context.newPage();
  await other.goto('/catalog');
  await expect(header(other).getByRole('button', { name: 'Sign in' })).toBeVisible();
});

test('cart: Signed-in user', async ({ page }) => {
  await page.goto('/catalog');
  await waitForProducts(page);
  await header(page).getByRole('button', { name: 'Sign in' }).click();
  await expect(header(page).getByText(DEMO_NAME)).toBeVisible();
  await addFromList(page, PRODUCTS.lamp.title, { label: 'Cart, 1 item' });
  await cartLink(page).click();
  await page.getByRole('button', { name: 'Checkout' }).click();

  await expect(page.getByLabel('Full name')).toHaveValue(DEMO_NAME);
  // Only the name is pre-filled.
  await expect(page.getByLabel('Email')).toHaveValue('');

  await page.getByLabel('Full name').fill('Ada Lovelace');
  await expect(page.getByLabel('Full name')).toHaveValue('Ada Lovelace');
});
