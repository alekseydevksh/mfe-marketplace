import type { Product } from '@mp/contracts';

import { CATEGORY_NAMES } from './seed';

export const SORT_VALUES = ['relevance', 'price-asc', 'price-desc', 'rating', 'title'] as const;
export type SortValue = (typeof SORT_VALUES)[number];

export const DEFAULT_PAGE_SIZE = 12;
export const MAX_PAGE_SIZE = 50;

export interface ProductQuery {
  q?: string;
  category?: string;
  sort?: string;
  page?: string | number;
  pageSize?: string | number;
}

export interface ProductPage {
  items: Product[];
  total: number;
  page: number;
  pageSize: number;
}

function toPositiveInt(value: string | number | undefined, fallback: number): number {
  const parsed = typeof value === 'number' ? value : Number.parseInt(value ?? '', 10);
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : fallback;
}

function isSortValue(value: string | undefined): value is SortValue {
  return SORT_VALUES.includes(value as SortValue);
}

/** Lower is better. Title matches come before description-only matches. */
function relevanceRank(product: Product, needle: string): number {
  const title = product.title.toLowerCase();
  if (title.startsWith(needle)) return 0;
  if (title.includes(needle)) return 1;
  return 2;
}

/**
 * Filters, sorts and paginates the products the way `GET /api/products` does
 * (mock-api spec, Product endpoints). Pure, so it is tested without a network.
 * An unknown `sort` means `relevance`; a bad `page` or `pageSize` falls back to the default.
 */
export function queryProducts(products: readonly Product[], query: ProductQuery): ProductPage {
  const needle = query.q?.trim().toLowerCase() ?? '';
  const sort: SortValue = isSortValue(query.sort) ? query.sort : 'relevance';
  const pageSize = Math.min(toPositiveInt(query.pageSize, DEFAULT_PAGE_SIZE), MAX_PAGE_SIZE);
  const page = toPositiveInt(query.page, 1);

  const matches = products.filter((product) => {
    if (query.category && product.category !== query.category) return false;
    if (!needle) return true;
    return (
      product.title.toLowerCase().includes(needle) ||
      product.description.toLowerCase().includes(needle)
    );
  });

  const sorted = [...matches];
  switch (sort) {
    case 'price-asc':
      sorted.sort((a, b) => a.priceCents - b.priceCents || a.title.localeCompare(b.title, 'en'));
      break;
    case 'price-desc':
      sorted.sort((a, b) => b.priceCents - a.priceCents || a.title.localeCompare(b.title, 'en'));
      break;
    case 'rating':
      sorted.sort((a, b) => b.rating - a.rating || a.title.localeCompare(b.title, 'en'));
      break;
    case 'title':
      sorted.sort((a, b) => a.title.localeCompare(b.title, 'en'));
      break;
    case 'relevance':
      // Array.prototype.sort is stable, so equal ranks keep the seed order.
      if (needle) sorted.sort((a, b) => relevanceRank(a, needle) - relevanceRank(b, needle));
      break;
  }

  const start = (page - 1) * pageSize;
  return { items: sorted.slice(start, start + pageSize), total: sorted.length, page, pageSize };
}

export interface CategoryCount {
  name: string;
  count: number;
}

/** `GET /api/categories`: every category with its number of products, in a fixed order. */
export function countCategories(products: readonly Product[]): CategoryCount[] {
  return CATEGORY_NAMES.map((name) => ({
    name,
    count: products.filter((product) => product.category === name).length,
  }));
}
