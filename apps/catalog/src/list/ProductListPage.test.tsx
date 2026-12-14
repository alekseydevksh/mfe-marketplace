import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { CatalogRoutes } from '../CatalogRoutes';
import { MOCK_STORAGE_KEY } from '../mocks/mock-mode';
import { PRODUCTS } from '../mocks/seed';
import { createCatalogQueryClient } from '../query-client';
import { server } from '../test-server';

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  localStorage.clear();
});
afterAll(() => server.close());

function renderAt(path: string) {
  const client = createCatalogQueryClient();
  const router = createMemoryRouter(
    [{ path: '/catalog/*', element: <CatalogRoutes client={client} /> }],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return {
    client,
    router,
    url: () => router.state.location.pathname + router.state.location.search,
  };
}

const titles = () => screen.getAllByRole('heading', { level: 2 }).map((node) => node.textContent);

describe('product list', () => {
  // Scenario: First page (catalog spec, Product list)
  it('First page: shows 12 products and pagination indicates more pages', async () => {
    renderAt('/catalog');
    expect(await screen.findByText('Aurora LED Desk Lamp')).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(12);
    expect(screen.getByText('24 products')).toBeTruthy();
    expect(screen.getByText('Page 1 of 2')).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Next' }).disabled).toBe(false);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Previous' }).disabled).toBe(true);
  });

  it('shows image, category, rating and price on each card, with the price from integer cents', async () => {
    renderAt('/catalog?q=Aurora');
    const card = (await screen.findByText('Aurora LED Desk Lamp')).closest('article');
    if (!card) throw new Error('card not found');
    const product = PRODUCTS.find((item) => item.title === 'Aurora LED Desk Lamp');
    const view = within(card);
    expect(view.getByText(product?.category ?? '')).toBeTruthy();
    expect(view.getByRole('img', { name: /Rated/ })).toBeTruthy();
    expect(view.getByText(/^\$\d+\.\d{2}$/)).toBeTruthy();
  });

  // Scenario: Shareable link (catalog spec, URL-driven state)
  it('Shareable link: a URL with category and sort shows that filtered, sorted list', async () => {
    renderAt('/catalog?category=Books&sort=price-asc');
    await screen.findByText('6 products in Books');
    const expected = PRODUCTS.filter((product) => product.category === 'Books')
      .sort((a, b) => a.priceCents - b.priceCents || a.title.localeCompare(b.title, 'en'))
      .map((product) => product.title);
    expect(titles()).toEqual(expected);
    expect(screen.getByRole('button', { name: /^Books/ }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(screen.getByLabelText<HTMLSelectElement>('Sort by').value).toBe('price-asc');
  });

  it('Shareable link: the page param is sent to the API with every other param', async () => {
    const urls: string[] = [];
    server.use(
      http.get('/api/products', ({ request }) => {
        urls.push(request.url);
        return undefined; // fall through to the real handler
      }),
    );
    renderAt('/catalog?category=Books&sort=price-asc&page=2');
    await screen.findByText('There are no products on this page.');
    const search = new URL(urls[0] ?? '').searchParams;
    expect(Object.fromEntries(search)).toEqual({ category: 'Books', sort: 'price-asc', page: '2' });
  });

  // Scenario: Filter resets page (catalog spec, URL-driven state)
  it('Filter resets page: selecting a category on a later page removes page from the URL', async () => {
    const { url } = renderAt('/catalog?page=2');
    await screen.findByText('Page 2 of 2');
    fireEvent.click(await screen.findByRole('button', { name: /^Books/ }));
    await screen.findByText('6 products in Books');
    expect(url()).toBe('/catalog?category=Books');
  });

  it('Filter resets page: changing the sort resets the page too', async () => {
    const { url } = renderAt('/catalog?page=2');
    await screen.findByText('Page 2 of 2');
    fireEvent.change(screen.getByLabelText('Sort by'), { target: { value: 'title' } });
    await screen.findByText('Page 1 of 2');
    expect(url()).toBe('/catalog?sort=title');
  });

  it('Pagination: Next and Previous move through the pages and the URL', async () => {
    const { url } = renderAt('/catalog');
    await screen.findByText('Page 1 of 2');
    const loaded = () =>
      waitFor(() => expect(screen.getByRole('list').getAttribute('aria-busy')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText('Page 2 of 2');
    await loaded();
    expect(url()).toBe('/catalog?page=2');
    expect(screen.getAllByRole('listitem')).toHaveLength(12);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Next' }).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    await screen.findByText('Page 1 of 2');
    await loaded();
    expect(url()).toBe('/catalog');
  });

  it('Back and forward restore earlier filter states', async () => {
    const { router, url } = renderAt('/catalog');
    await screen.findByText('24 products');
    fireEvent.click(screen.getByRole('button', { name: /^Books/ }));
    await screen.findByText('6 products in Books');

    await router.navigate(-1);
    await screen.findByText('24 products');
    expect(url()).toBe('/catalog');
    expect(screen.getByRole('button', { name: /^All/ }).getAttribute('aria-pressed')).toBe('true');

    await router.navigate(1);
    await screen.findByText('6 products in Books');
    expect(url()).toBe('/catalog?category=Books');
  });

  // Scenario: Counts (catalog spec, Categories)
  it('Counts: each category shows the number of products in it', async () => {
    renderAt('/catalog');
    expect(await screen.findByRole('button', { name: 'All (24)' })).toBeTruthy();
    for (const name of ['Electronics', 'Home', 'Books', 'Outdoor']) {
      const count = PRODUCTS.filter((product) => product.category === name).length;
      expect(screen.getByRole('button', { name: `${name} (${String(count)})` })).toBeTruthy();
    }
  });

  it('Categories: pressing the selected category clears it', async () => {
    const { url } = renderAt('/catalog?category=Books');
    fireEvent.click(await screen.findByRole('button', { name: /^Books/ }));
    await screen.findByText('24 products');
    expect(url()).toBe('/catalog');
  });

  // Scenario: Data access (catalog spec): query keys include all filter params
  it('Data access: every combination of params is cached under its own key', async () => {
    const { client } = renderAt('/catalog');
    await screen.findByText('Page 1 of 2');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText('Page 2 of 2');
    fireEvent.change(screen.getByLabelText('Sort by'), { target: { value: 'rating' } });
    await screen.findByText('Page 1 of 2');

    const keys = client
      .getQueryCache()
      .findAll({ queryKey: ['products'] })
      .map((query) => query.queryKey[1]);
    expect(keys).toEqual(
      expect.arrayContaining([
        { q: '', category: '', sort: 'relevance', page: 1 },
        { q: '', category: '', sort: 'relevance', page: 2 },
        { q: '', category: '', sort: 'rating', page: 1 },
      ]),
    );
  });
});

describe('product list async states', () => {
  it('Loading: shows skeletons with a status message until the products arrive', async () => {
    renderAt('/catalog');
    expect(screen.getByRole('status').textContent).toBe('Loading products…');
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
    await screen.findByText('Aurora LED Desk Lamp');
    expect(screen.queryByText('Loading products…')).toBeNull();
  });

  it('Pagination keeps the previous page visible while the next one loads', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    renderAt('/catalog');
    await screen.findByText('Page 1 of 2');
    const firstPageTitles = titles();

    server.use(
      http.get('/api/products', async () => {
        await gate;
        return undefined;
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    // The next page is still loading: the old one is on screen and marked busy.
    expect(titles()).toEqual(firstPageTitles);
    expect(screen.getByRole('list').getAttribute('aria-busy')).toBe('true');
    // The label follows the URL and the buttons are blocked, so a second click adds no history entry.
    expect(screen.getByText('Page 2 of 2')).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Next' }).disabled).toBe(true);

    release();
    await screen.findByText('Page 2 of 2');
    await waitFor(() => expect(titles()).not.toEqual(firstPageTitles));
    expect(screen.getByRole('list').getAttribute('aria-busy')).toBeNull();
  });

  // Scenario: Empty results (catalog spec, Async states)
  it('Empty results: shows an empty state and "Clear filters" resets the URL params', async () => {
    const { url } = renderAt('/catalog?q=zzzz&category=Books&sort=title');
    expect(await screen.findByText('No products match your search.')).toBeTruthy();
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    await screen.findByText('24 products');
    expect(url()).toBe('/catalog');
  });

  it('Clear filters is also offered next to the results while filters are active', async () => {
    const { url } = renderAt('/catalog?category=Books');
    await screen.findByText('6 products in Books');
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    await screen.findByText('24 products');
    expect(url()).toBe('/catalog');
  });

  // Scenario: API error (catalog spec, Async states)
  it('API error: mp:mock=error shows an error state and Retry refetches', async () => {
    localStorage.setItem(MOCK_STORAGE_KEY, 'error');
    renderAt('/catalog');
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Could not load products');

    localStorage.removeItem(MOCK_STORAGE_KEY);
    fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Aurora LED Desk Lamp')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('keeps the list usable when only the categories fail', async () => {
    server.use(http.get('/api/categories', () => new HttpResponse(null, { status: 500 })));
    renderAt('/catalog');
    expect(await screen.findByText('Aurora LED Desk Lamp')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
