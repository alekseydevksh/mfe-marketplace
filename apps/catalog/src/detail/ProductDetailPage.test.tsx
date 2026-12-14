import { formatPrice } from '@mp/ui';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { CatalogRoutes } from '../CatalogRoutes';
import { PRODUCTS } from '../mocks/seed';
import { createCatalogQueryClient } from '../query-client';
import { server } from '../test-server';

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  localStorage.clear();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

function renderAt(path: string) {
  const router = createMemoryRouter(
    [{ path: '/catalog/*', element: <CatalogRoutes client={createCatalogQueryClient()} /> }],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return { router, url: () => router.state.location.pathname + router.state.location.search };
}

/** Records every `mp:*` event dispatched on window, in order. */
function recordEvents() {
  const seen: { type: string; detail: Record<string, unknown> }[] = [];
  const listener = (event: Event) =>
    seen.push({ type: event.type, detail: (event as CustomEvent<Record<string, unknown>>).detail });
  const types = ['mp:cart:add', 'mp:ui:toast'];
  for (const type of types) window.addEventListener(type, listener);
  return {
    seen,
    stop: () => {
      for (const type of types) window.removeEventListener(type, listener);
    },
  };
}

const inStock = PRODUCTS.find((product) => product.stock > 5);
const soldOut = PRODUCTS.find((product) => product.stock === 0);
if (!inStock || !soldOut) throw new Error('seed data must have an in-stock and a sold-out product');

describe('product detail', () => {
  it('shows image, description, price, stock and a quantity selector from 1 to 10', async () => {
    renderAt(`/catalog/${inStock.id}`);
    expect(await screen.findByRole('heading', { level: 1, name: inStock.title })).toBeTruthy();
    expect(screen.getByText(inStock.description)).toBeTruthy();
    expect(screen.getByText('In stock')).toBeTruthy();
    expect(screen.getByText(formatPrice(inStock.priceCents))).toBeTruthy();
    const spinner = screen.getByRole('spinbutton');
    expect(spinner.getAttribute('aria-valuemin')).toBe('1');
    expect(spinner.getAttribute('aria-valuemax')).toBe('10');
  });

  // Scenario: Out of stock (catalog spec, Product detail)
  it('Out of stock: "Add to cart" is disabled and a stock message is shown', async () => {
    renderAt(`/catalog/${soldOut.id}`);
    await screen.findByRole('heading', { level: 1, name: soldOut.title });
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Add to cart' }).disabled).toBe(
      true,
    );
    expect(screen.getByText('Out of stock')).toBeTruthy();
    expect(screen.queryByRole('spinbutton')).toBeNull();
  });

  it('resets the quantity when the route changes to another product', async () => {
    const other = PRODUCTS.find((product) => product.stock > 5 && product.id !== inStock.id);
    if (!other) throw new Error('seed data must have a second in-stock product');
    const { router } = renderAt(`/catalog/${inStock.id}`);
    await screen.findByRole('heading', { level: 1, name: inStock.title });
    fireEvent.click(screen.getByRole('button', { name: 'Increase quantity' }));
    expect(screen.getByRole('spinbutton').textContent).toBe('2');
    await router.navigate(`/catalog/${other.id}`);
    await screen.findByRole('heading', { level: 1, name: other.title });
    expect(screen.getByRole('spinbutton').textContent).toBe('1');
  });

  // Scenario: Unknown product (catalog spec, Product detail)
  it('Unknown product: a "product not found" state links back to the list', async () => {
    const { router } = renderAt('/catalog/unknown-id');
    expect(await screen.findByRole('heading', { name: 'Product not found' })).toBeTruthy();
    fireEvent.click(screen.getByRole('link', { name: 'Back to results' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/catalog'));
  });

  it('Back to results keeps the search params of the list', async () => {
    const { router, url } = renderAt('/catalog?category=Books&sort=price-asc');
    const book = PRODUCTS.filter((product) => product.category === 'Books').sort(
      (a, b) => a.priceCents - b.priceCents,
    )[0];
    fireEvent.click(await screen.findByRole('link', { name: book?.title ?? '' }));
    expect(await screen.findByRole('heading', { level: 1, name: book?.title })).toBeTruthy();
    expect(url()).toBe(`/catalog/${book?.id}?category=Books&sort=price-asc`);

    fireEvent.click(screen.getByRole('link', { name: 'Back to results' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/catalog'));
    expect(url()).toBe('/catalog?category=Books&sort=price-asc');
  });

  it('shows an error state with Retry when the product cannot be loaded', async () => {
    localStorage.setItem('mp:mock', 'error');
    renderAt(`/catalog/${inStock.id}`);
    expect((await screen.findByRole('alert')).textContent).toContain('Could not load');
    localStorage.removeItem('mp:mock');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('heading', { level: 1, name: inStock.title })).toBeTruthy();
  });
});

describe('add to cart', () => {
  // Scenario: Add from the list (catalog spec, Add to cart via events)
  it('Add from the list: dispatches cart:add with quantity 1, then a toast', async () => {
    const events = recordEvents();
    renderAt(`/catalog?q=${encodeURIComponent(inStock.title)}`);
    fireEvent.click(await screen.findByRole('button', { name: `Add ${inStock.title} to cart` }));
    events.stop();

    expect(events.seen.map((event) => event.type)).toEqual(['mp:cart:add', 'mp:ui:toast']);
    expect(events.seen[0]?.detail).toEqual({
      v: 1,
      productId: inStock.id,
      title: inStock.title,
      unitPriceCents: inStock.priceCents,
      imageUrl: inStock.imageUrl,
      quantity: 1,
    });
    expect(events.seen[1]?.detail).toMatchObject({ v: 1, kind: 'success' });
  });

  it('adds the selected quantity from the detail page', async () => {
    const events = recordEvents();
    renderAt(`/catalog/${inStock.id}`);
    await screen.findByRole('heading', { level: 1, name: inStock.title });
    fireEvent.click(screen.getByRole('button', { name: 'Increase quantity' }));
    fireEvent.click(screen.getByRole('button', { name: 'Increase quantity' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }));
    events.stop();

    expect(events.seen[0]?.detail).toMatchObject({ productId: inStock.id, quantity: 3 });
    expect(events.seen[1]?.type).toBe('mp:ui:toast');
  });

  it('does not offer more than the stock of a product', async () => {
    const scarce = PRODUCTS.find((product) => product.stock > 0 && product.stock < 10);
    if (!scarce) throw new Error('seed data must have a product with stock below 10');
    renderAt(`/catalog/${scarce.id}`);
    await screen.findByRole('heading', { level: 1, name: scarce.title });
    expect(screen.getByRole('spinbutton').getAttribute('aria-valuemax')).toBe(String(scarce.stock));
  });

  it('disables "Add to cart" on the card of a sold-out product and emits nothing', async () => {
    const events = recordEvents();
    renderAt(`/catalog?q=${encodeURIComponent(soldOut.title)}`);
    const button = await screen.findByRole<HTMLButtonElement>('button', {
      name: `${soldOut.title}: out of stock`,
    });
    expect(button.disabled).toBe(true);
    fireEvent.click(button);
    events.stop();
    expect(events.seen).toHaveLength(0);
  });
});
