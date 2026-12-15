// A contract violation is dropped at the receiver and never breaks the page (contracts spec, cart spec: Invalid event).
import type { Page } from '@playwright/test';

import { addFromList, cartLink, expect, PRODUCTS, test, waitForProducts } from '../support/test';

function dispatchCartAdd(page: Page, detail: Record<string, unknown>): Promise<void> {
  return page.evaluate((payload) => {
    window.dispatchEvent(new CustomEvent('mp:cart:add', { detail: payload }));
  }, detail);
}

const valid = {
  v: 1,
  productId: 'x',
  title: 'X',
  unitPriceCents: 100,
  imageUrl: 'data:image/svg+xml,x',
  quantity: 1,
};

test('cart: Invalid event', async ({ page, pageErrors }) => {
  await page.goto('/catalog');
  await waitForProducts(page);
  await addFromList(page, PRODUCTS.lamp.title, { label: 'Cart, 1 item' });
  const before = await page.evaluate(() => localStorage.getItem('mp:cart:v1'));

  await dispatchCartAdd(page, { ...valid, unitPriceCents: -500 });
  await dispatchCartAdd(page, { ...valid, unitPriceCents: 19.99 });
  await dispatchCartAdd(page, { ...valid, quantity: 0 });
  await dispatchCartAdd(page, { v: 1 });

  // Nothing changed and nothing crashed.
  await page.waitForTimeout(300);
  await expect(cartLink(page)).toHaveAccessibleName('Cart, 1 item');
  expect(await page.evaluate(() => localStorage.getItem('mp:cart:v1'))).toBe(before);
  expect(pageErrors).toEqual([]);

  // The same event with a valid payload is accepted, so the listener is still alive.
  await dispatchCartAdd(page, valid);
  await expect(cartLink(page)).toHaveAccessibleName('Cart, 2 items');
});

test('contracts: Version mismatch', async ({ page, pageErrors }) => {
  await page.goto('/catalog');
  await waitForProducts(page);

  await dispatchCartAdd(page, { ...valid, v: 2 });
  await page.waitForTimeout(300);
  await expect(cartLink(page)).toHaveAccessibleName('Cart');
  expect(pageErrors).toEqual([]);
});
