import { describe, expect, it } from 'vitest';

import { countCategories, DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE, queryProducts } from './query';
import { PRODUCTS } from './seed';

describe('queryProducts', () => {
  // Scenario: First page (catalog spec, Product list). The pagination controls are Step 10.
  it('First page: returns 12 products and a total that says there is more', () => {
    const result = queryProducts(PRODUCTS, {});
    expect(result.items).toHaveLength(12);
    expect(result).toMatchObject({ total: 24, page: 1, pageSize: DEFAULT_PAGE_SIZE });
  });

  it('returns the second page and then an empty page past the end', () => {
    expect(queryProducts(PRODUCTS, { page: 2 }).items).toHaveLength(12);
    expect(queryProducts(PRODUCTS, { page: 3 }).items).toEqual([]);
  });

  it('does not repeat products across pages', () => {
    const ids = [1, 2].flatMap((page) => queryProducts(PRODUCTS, { page }).items.map((p) => p.id));
    expect(new Set(ids).size).toBe(24);
  });

  it('honors pageSize, within bounds', () => {
    expect(queryProducts(PRODUCTS, { pageSize: 5 }).items).toHaveLength(5);
    expect(queryProducts(PRODUCTS, { pageSize: 5000 }).pageSize).toBe(MAX_PAGE_SIZE);
  });

  it('falls back to defaults for a bad page or pageSize', () => {
    expect(queryProducts(PRODUCTS, { page: '0', pageSize: 'abc' })).toMatchObject({
      page: 1,
      pageSize: DEFAULT_PAGE_SIZE,
    });
    expect(queryProducts(PRODUCTS, { page: '-4' }).page).toBe(1);
  });

  // Scenario: Search (mock-api spec, Product endpoints)
  it('Search: q=lamp returns only products with "lamp" in title or description, and total matches', () => {
    const result = queryProducts(PRODUCTS, { q: 'lamp' });
    const expected = PRODUCTS.filter((p) => /lamp/i.test(`${p.title} ${p.description}`));
    expect(result.total).toBe(expected.length);
    expect(result.items.map((p) => p.id).sort()).toEqual(expected.map((p) => p.id).sort());
    expect(result.items.map((p) => p.id)).toEqual(
      expect.arrayContaining(['aurora-led-desk-lamp', 'ceramic-table-lamp', 'trail-headlamp']),
    );
  });

  it('search is case-insensitive and also reads descriptions', () => {
    expect(queryProducts(PRODUCTS, { q: 'LAMP' }).total).toBe(
      queryProducts(PRODUCTS, { q: 'lamp' }).total,
    );
    const byDescription = queryProducts(PRODUCTS, { q: 'hot-swappable' });
    expect(byDescription.items.map((p) => p.id)).toEqual(['atlas-mechanical-keyboard']);
  });

  it('ranks title matches before description-only matches under relevance', () => {
    const items = queryProducts(PRODUCTS, { q: 'cast iron' }).items;
    expect(items[0]?.title.toLowerCase()).toContain('cast iron');
    expect(items.map((p) => p.id)).toContain('cooking-with-cast-iron');
  });

  it('returns nothing, with total 0, when a search matches nothing', () => {
    expect(queryProducts(PRODUCTS, { q: 'zzzz-no-such-thing' })).toMatchObject({
      items: [],
      total: 0,
    });
  });

  it('filters by category and combines it with search', () => {
    const books = queryProducts(PRODUCTS, { category: 'Books' });
    expect(books.total).toBe(6);
    expect(books.items.every((p) => p.category === 'Books')).toBe(true);
    expect(queryProducts(PRODUCTS, { category: 'Books', q: 'lamp' }).total).toBe(0);
    expect(queryProducts(PRODUCTS, { category: 'Nope' }).total).toBe(0);
  });

  it('sorts by ascending and descending price', () => {
    const asc = queryProducts(PRODUCTS, { sort: 'price-asc', pageSize: 50 }).items;
    const desc = queryProducts(PRODUCTS, { sort: 'price-desc', pageSize: 50 }).items;
    expect(asc.map((p) => p.priceCents)).toEqual(
      [...asc.map((p) => p.priceCents)].sort((a, b) => a - b),
    );
    expect(desc.map((p) => p.priceCents)).toEqual([...asc.map((p) => p.priceCents)].reverse());
  });

  it('sorts by rating (best first) and by title (A to Z)', () => {
    const byRating = queryProducts(PRODUCTS, { sort: 'rating', pageSize: 50 }).items;
    expect(byRating[0]?.rating).toBe(Math.max(...PRODUCTS.map((p) => p.rating)));
    const byTitle = queryProducts(PRODUCTS, { sort: 'title', pageSize: 50 }).items;
    expect(byTitle.map((p) => p.title)).toEqual(
      [...byTitle.map((p) => p.title)].sort((a, b) => a.localeCompare(b)),
    );
  });

  it('treats an unknown sort as relevance (seed order)', () => {
    expect(queryProducts(PRODUCTS, { sort: 'bogus' }).items.map((p) => p.id)).toEqual(
      queryProducts(PRODUCTS, { sort: 'relevance' }).items.map((p) => p.id),
    );
  });

  it('applies the filter before pagination (Books sorted by price, page 2 of size 4)', () => {
    const result = queryProducts(PRODUCTS, {
      category: 'Books',
      sort: 'price-asc',
      page: 2,
      pageSize: 4,
    });
    expect(result).toMatchObject({ total: 6, page: 2, pageSize: 4 });
    expect(result.items).toHaveLength(2);
  });
});

describe('countCategories', () => {
  // Scenario: Counts (catalog spec, Categories). The chips that show them are Step 10.
  it('Counts: every category comes with its number of products', () => {
    expect(countCategories(PRODUCTS)).toEqual([
      { name: 'Electronics', count: 6 },
      { name: 'Home', count: 6 },
      { name: 'Books', count: 6 },
      { name: 'Outdoor', count: 6 },
    ]);
  });
});
