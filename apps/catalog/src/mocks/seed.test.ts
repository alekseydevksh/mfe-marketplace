import { ProductSchema } from '@mp/contracts';
import { describe, expect, it, vi } from 'vitest';

import { CATEGORY_NAMES, PRODUCTS } from './seed';

describe('seed data', () => {
  it('has 24 products in 4 categories with 6 each', () => {
    expect(PRODUCTS).toHaveLength(24);
    expect(CATEGORY_NAMES).toEqual(['Electronics', 'Home', 'Books', 'Outdoor']);
    for (const name of CATEGORY_NAMES) {
      expect(PRODUCTS.filter((product) => product.category === name)).toHaveLength(6);
    }
  });

  it('matches the shared Product schema with unique slug ids', () => {
    for (const product of PRODUCTS) {
      expect(ProductSchema.safeParse(product).success).toBe(true);
      expect(product.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
    expect(new Set(PRODUCTS.map((product) => product.id)).size).toBe(24);
  });

  it('keeps money as integer cents and ratings between 1.0 and 5.0', () => {
    for (const product of PRODUCTS) {
      expect(Number.isInteger(product.priceCents)).toBe(true);
      expect(product.rating).toBeGreaterThanOrEqual(1);
      expect(product.rating).toBeLessThanOrEqual(5);
    }
  });

  it('includes products that are out of stock', () => {
    expect(PRODUCTS.some((product) => product.stock === 0)).toBe(true);
  });

  it('uses generated data URI images, so no external request is made', () => {
    for (const product of PRODUCTS) {
      expect(product.imageUrl.startsWith('data:image/svg+xml,')).toBe(true);
    }
  });

  // Scenario: Stable data (mock-api spec, Seed data)
  it('Stable data: a fresh copy of the module gives the same products, ids and prices', async () => {
    vi.resetModules();
    const { PRODUCTS: again } = await import('./seed');
    expect(again).not.toBe(PRODUCTS);
    expect(again).toEqual(PRODUCTS);
  });
});
