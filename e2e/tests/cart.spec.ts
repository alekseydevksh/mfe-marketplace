// Add to cart, the cart page and persistence, across catalog, header and cart remotes.
import {
  addButton,
  addFromList,
  cartLink,
  expect,
  PRODUCTS,
  test,
  waitForProducts,
} from '../support/test';

test.describe('adding', () => {
  test('catalog: Add from the list', async ({ page }) => {
    await page.goto('/catalog');
    await waitForProducts(page);
    // The event is the only link between the catalog and the cart, so watch it on `window`.
    await page.evaluate(() => {
      (window as unknown as { __added: unknown[] }).__added = [];
      window.addEventListener('mp:cart:add', (event) =>
        (window as unknown as { __added: unknown[] }).__added.push((event as CustomEvent).detail),
      );
    });

    await addFromList(page, PRODUCTS.lamp.title, { label: 'Cart, 1 item' });

    await expect(page.getByText(`Added ${PRODUCTS.lamp.title} to your cart`)).toBeVisible();
    const events = await page.evaluate(() => (window as unknown as { __added: unknown[] }).__added);
    expect(events).toEqual([
      expect.objectContaining({
        v: 1,
        productId: PRODUCTS.lamp.id,
        title: PRODUCTS.lamp.title,
        unitPriceCents: PRODUCTS.lamp.cents,
        quantity: 1,
        imageUrl: expect.stringMatching(/^data:image\//),
      }),
    ]);
  });

  test('header: Add to cart (badge) from the detail page with a quantity', async ({ page }) => {
    await page.goto(`/catalog/${PRODUCTS.mouse.id}`);
    await expect(page.getByRole('heading', { name: PRODUCTS.mouse.title })).toBeVisible();
    await page.getByRole('button', { name: 'Increase quantity' }).click();
    await page.getByRole('button', { name: 'Increase quantity' }).click();
    await page.getByRole('button', { name: 'Add to cart' }).click();
    await expect(cartLink(page)).toHaveAccessibleName('Cart, 3 items');
    await expect(page.getByText(`Added 3 × ${PRODUCTS.mouse.title} to your cart`)).toBeVisible();
  });

  test('cart: Clamp', async ({ page }) => {
    await page.goto(`/catalog/${PRODUCTS.mouse.id}`);
    await expect(page.getByRole('heading', { name: PRODUCTS.mouse.title })).toBeVisible();
    await page
      .getByRole('spinbutton', { name: `Quantity of ${PRODUCTS.mouse.title}` })
      .press('End');
    await page.getByRole('button', { name: 'Add to cart' }).click();
    await page.getByRole('button', { name: 'Add to cart' }).click();
    // 10 + 10 is clamped to 10 per line.
    await expect(cartLink(page)).toHaveAccessibleName('Cart, 10 items');
  });
});

test.describe('cart page', () => {
  test('cart: Empty cart', async ({ page }) => {
    await page.goto('/cart');
    await expect(page.getByText('Your cart is empty.')).toBeVisible();
    await page.getByRole('link', { name: 'Browse the catalog' }).click();
    await expect(page).toHaveURL(/\/catalog$/);
  });

  test('cart: quantity, Remove and Free shipping threshold', async ({ page }) => {
    await page.goto('/catalog');
    await waitForProducts(page);
    await addFromList(page, PRODUCTS.mouse.title, { label: 'Cart, 1 item' });
    await addFromList(page, PRODUCTS.keyboard.title, { label: 'Cart, 2 items' });
    await page.getByRole('link', { name: /^Cart/ }).click();

    const lines = page.getByRole('list', { name: 'Cart items' });
    await expect(lines.getByRole('listitem')).toHaveCount(2);
    const summary = page.getByRole('region', { name: 'Order summary' });
    // 29.00 + 119.00 = 148.00, over the 100.00 threshold: shipping is free.
    await expect(summary).toContainText('$148.00');
    await expect(summary).toContainText('Free');
    await expect(summary.getByText('Your order ships free.')).toBeVisible();

    // Removing the keyboard drops the subtotal to 29.00: shipping 7.50 and a hint with the remainder.
    await page.getByRole('button', { name: `Remove ${PRODUCTS.keyboard.title}` }).click();
    await expect(lines.getByRole('listitem')).toHaveCount(1);
    await expect(summary).toContainText('$7.50');
    await expect(summary).toContainText('$36.50');
    await expect(summary.getByRole('status')).toContainText('Add $71.00 more for free shipping.');
    await expect(cartLink(page)).toHaveAccessibleName('Cart, 1 item');

    // The stepper changes the line total: 4 x 29.00 = 116.00, which is free shipping again.
    const quantity = page.getByRole('spinbutton', { name: `Quantity of ${PRODUCTS.mouse.title}` });
    await quantity.press('ArrowUp');
    await quantity.press('ArrowUp');
    await quantity.press('ArrowUp');
    await expect(summary).toContainText('$116.00');
    await expect(summary.getByText('Your order ships free.')).toBeVisible();
    await expect(cartLink(page)).toHaveAccessibleName('Cart, 4 items');

    await page.getByRole('button', { name: 'Clear cart' }).click();
    await expect(page.getByText('Your cart is empty.')).toBeVisible();
    await expect(cartLink(page)).toHaveAccessibleName('Cart');
  });
});

test.describe('persistence', () => {
  test('header: Reload', async ({ page }) => {
    await page.goto('/catalog');
    await waitForProducts(page);
    await addFromList(page, PRODUCTS.lamp.title, { label: 'Cart, 1 item' });
    await addFromList(page, PRODUCTS.mouse.title, { label: 'Cart, 2 items' });

    await page.reload();
    await expect(cartLink(page)).toHaveAccessibleName('Cart, 2 items');

    await cartLink(page).click();
    await expect(page.getByRole('link', { name: PRODUCTS.lamp.title })).toBeVisible();
    await expect(page.getByRole('link', { name: PRODUCTS.mouse.title })).toBeVisible();
  });

  test('shell: Cart state on every page', async ({ page }) => {
    await page.goto('/catalog');
    await waitForProducts(page);
    await addFromList(page, PRODUCTS.lamp.title, { label: 'Cart, 1 item' });

    // A fresh page load of a route that has nothing to do with the cart.
    await page.goto('/about');
    await expect(cartLink(page)).toHaveAccessibleName('Cart, 1 item');
  });

  test('cart: Two tabs', async ({ context, page }) => {
    await page.goto('/catalog');
    await waitForProducts(page);
    const other = await context.newPage();
    await other.goto('/about');
    await expect(cartLink(other)).toHaveAccessibleName('Cart');

    await addButton(page, PRODUCTS.lamp.title).click();
    await expect(cartLink(page)).toHaveAccessibleName('Cart, 1 item');
    // No reload in the other tab.
    await expect(cartLink(other)).toHaveAccessibleName('Cart, 1 item');
  });
});
