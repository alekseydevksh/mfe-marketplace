import { expect, type Page, test as base } from '@playwright/test';

interface Fixtures {
  /** Uncaught errors of the page. Every test asserts that none happened (a remote must not crash the page). */
  pageErrors: Error[];
}

export const test = base.extend<Fixtures>({
  pageErrors: [
    async ({ page }, use) => {
      const errors: Error[] = [];
      page.on('pageerror', (error) => errors.push(error));
      await use(errors);
      expect(errors, 'uncaught errors in the page').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** Products of the seed data (apps/catalog/src/mocks/seed.ts) that the tests rely on. */
export const PRODUCTS = {
  lamp: { id: 'aurora-led-desk-lamp', title: 'Aurora LED Desk Lamp', cents: 4900 },
  mouse: { id: 'orbit-wireless-mouse', title: 'Orbit Wireless Mouse', cents: 2900 },
  keyboard: { id: 'atlas-mechanical-keyboard', title: 'Atlas Mechanical Keyboard', cents: 11900 },
  outOfStock: { id: 'vertex-usb-c-hub', title: 'Vertex USB-C Hub', cents: 3900 },
} as const;

/** "$1,234.50" to 123450. */
export function toCents(text: string): number {
  const digits = text.replace(/[^\d.]/g, '');
  return Math.round(Number(digits) * 100);
}

/** Waits until the catalog list shows its products. */
export async function waitForProducts(page: Page): Promise<void> {
  await expect(page.getByRole('button', { name: /^Add .+ to cart$/ }).first()).toBeVisible();
}

/** The "Add to cart" button of one card in the list. */
export function addButton(page: Page, title: string) {
  return page.getByRole('button', { name: `Add ${title} to cart` });
}

/** The cart link in the header. Its accessible name carries the quantity: "Cart, 3 items". */
export function cartLink(page: Page) {
  return page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: /^Cart/ });
}

/** Puts the mock API into `error` or `slow` mode (or back to normal with `null`) for this page. */
export async function setMockMode(page: Page, mode: 'error' | 'slow' | null): Promise<void> {
  await page.evaluate((value) => {
    if (value === null) localStorage.removeItem('mp:mock');
    else localStorage.setItem('mp:mock', value);
  }, mode);
}

/** Adds `product` from the list and waits until the header badge shows the new total. */
export async function addFromList(
  page: Page,
  title: string,
  expectedBadge: { label: string },
): Promise<void> {
  await addButton(page, title).click();
  await expect(cartLink(page)).toHaveAccessibleName(expectedBadge.label);
}
