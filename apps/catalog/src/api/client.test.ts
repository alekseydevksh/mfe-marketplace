import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { MOCK_STORAGE_KEY } from '../mocks/mock-mode';
import { server } from '../test-server';
import {
  ApiError,
  buildProductsUrl,
  fetchCategories,
  fetchProduct,
  fetchProducts,
  InvalidResponseError,
} from './client';

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  localStorage.clear();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

describe('buildProductsUrl', () => {
  it('sends only the params that are set', () => {
    expect(buildProductsUrl()).toBe('/api/products');
    expect(buildProductsUrl({ q: '', category: 'Books', page: 2 })).toBe(
      '/api/products?category=Books&page=2',
    );
  });

  it('encodes values', () => {
    expect(buildProductsUrl({ q: 'desk lamp & more' })).toBe('/api/products?q=desk+lamp+%26+more');
  });
});

describe('API client', () => {
  it('parses a product page', async () => {
    const page = await fetchProducts({ category: 'Home', pageSize: 3 });
    expect(page).toMatchObject({ total: 6, page: 1, pageSize: 3 });
    expect(page.items).toHaveLength(3);
  });

  it('parses one product and the category list', async () => {
    expect((await fetchProduct('linen-throw-blanket')).title).toBe('Linen Throw Blanket');
    expect(await fetchCategories()).toHaveLength(4);
  });

  it('throws ApiError with the status for a 404 and a 500', async () => {
    await expect(fetchProduct('nope')).rejects.toMatchObject({ name: 'ApiError', status: 404 });
    localStorage.setItem(MOCK_STORAGE_KEY, 'error');
    const error = await fetchProducts().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(500);
  });

  // Scenario: Invalid response (catalog spec, Data access)
  it('Invalid response: a product that does not match the schema is an error and is reported', async () => {
    const report = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.use(
      http.get('/api/products', () =>
        HttpResponse.json({
          items: [{ id: 'x', title: 'Broken', priceCents: 12.5 }],
          total: 1,
          page: 1,
          pageSize: 12,
        }),
      ),
    );
    await expect(fetchProducts()).rejects.toBeInstanceOf(InvalidResponseError);
    expect(report).toHaveBeenCalledOnce();
  });

  it('Invalid response: a 2xx answer that is not JSON is an InvalidResponseError and is reported', async () => {
    const report = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.use(
      http.get('/api/categories', () => new HttpResponse('<html>oops</html>', { status: 200 })),
    );
    await expect(fetchCategories()).rejects.toBeInstanceOf(InvalidResponseError);
    expect(report).toHaveBeenCalledOnce();
  });

  it('rejects a response that is not the expected shape at all', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.use(http.get('/api/categories', () => HttpResponse.json({ nope: true })));
    await expect(fetchCategories()).rejects.toBeInstanceOf(InvalidResponseError);
  });
});
