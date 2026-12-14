import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { server } from '../test-server';
import { MOCK_STORAGE_KEY } from './mock-mode';
import type { CategoryCount, ProductPage } from './query';

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  localStorage.clear();
});
afterAll(() => server.close());

const get = (path: string) => fetch(new URL(path, location.href));
const getJson = async <T>(path: string): Promise<T> => (await get(path)).json() as Promise<T>;

describe('catalog handlers', () => {
  it('GET /api/products returns { items, total, page, pageSize }', async () => {
    const response = await get('/api/products');
    expect(response.status).toBe(200);
    const body = (await response.json()) as ProductPage;
    expect(body).toMatchObject({ total: 24, page: 1, pageSize: 12 });
    expect(body.items).toHaveLength(12);
  });

  it('Search: GET /api/products?q=lamp returns only matching products and a matching total', async () => {
    const body = await getJson<ProductPage>('/api/products?q=lamp');
    expect(body.total).toBe(body.items.length);
    expect(body.total).toBeGreaterThanOrEqual(3);
    for (const product of body.items) {
      expect(`${product.title} ${product.description}`.toLowerCase()).toContain('lamp');
    }
  });

  it('filters, sorts and paginates through query params', async () => {
    const body = await getJson<ProductPage>(
      '/api/products?category=Books&sort=price-asc&page=2&pageSize=4',
    );
    expect(body).toMatchObject({ total: 6, page: 2, pageSize: 4 });
    expect(body.items).toHaveLength(2);
  });

  it('GET /api/products/:id returns the product', async () => {
    const response = await get('/api/products/aurora-led-desk-lamp');
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      id: 'aurora-led-desk-lamp',
      category: 'Electronics',
    });
  });

  it('GET /api/products/:id returns 404 for an unknown id', async () => {
    expect((await get('/api/products/nope')).status).toBe(404);
  });

  it('GET /api/categories returns names with counts', async () => {
    const body = await getJson<CategoryCount[]>('/api/categories');
    expect(body).toHaveLength(4);
    expect(body[0]).toEqual({ name: 'Electronics', count: 6 });
  });

  // Scenario: Error mode (mock-api spec, Realistic behavior)
  it('Error mode: every API call returns 500 when mp:mock is "error"', async () => {
    localStorage.setItem(MOCK_STORAGE_KEY, 'error');
    for (const path of ['/api/products', '/api/products/aurora-led-desk-lamp', '/api/categories']) {
      expect((await get(path)).status).toBe(500);
    }
  });

  it('switching mp:mock back restores normal answers without a reload', async () => {
    localStorage.setItem(MOCK_STORAGE_KEY, 'error');
    expect((await get('/api/products')).status).toBe(500);
    localStorage.removeItem(MOCK_STORAGE_KEY);
    expect((await get('/api/products')).status).toBe(200);
  });
});
