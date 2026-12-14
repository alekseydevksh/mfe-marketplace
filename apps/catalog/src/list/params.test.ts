import { describe, expect, it } from 'vitest';

import { SORT_VALUES } from '../mocks/query';
import {
  applyPatch,
  clearedParams,
  hasActiveFilters,
  parseCatalogParams,
  SORT_OPTIONS,
} from './params';

const parse = (query: string) => parseCatalogParams(new URLSearchParams(query));

describe('catalog params', () => {
  it('offers the same sort values as the mock API', () => {
    expect(SORT_OPTIONS.map((option) => option.value)).toEqual([...SORT_VALUES]);
  });

  it('reads defaults from an empty URL', () => {
    expect(parse('')).toEqual({ q: '', category: '', sort: 'relevance', page: 1 });
  });

  it('reads every param', () => {
    expect(parse('q=lamp&category=Home&sort=price-desc&page=3')).toEqual({
      q: 'lamp',
      category: 'Home',
      sort: 'price-desc',
      page: 3,
    });
  });

  it.each(['0', '-2', 'abc', '1.5', '', '99999999999999999999'])(
    'falls back to page 1 for page=%j',
    (page) => {
      expect(parse(`page=${page}`).page).toBe(1);
    },
  );

  it('falls back to relevance for an unknown sort', () => {
    expect(parse('sort=cheapest').sort).toBe('relevance');
  });

  it('resets the page when a filter changes', () => {
    const next = applyPatch(new URLSearchParams('category=Books&page=3'), { sort: 'rating' });
    expect(next.toString()).toBe('category=Books&sort=rating');
  });

  it('keeps an explicit page and leaves defaults and the page 1 out of the URL', () => {
    expect(applyPatch(new URLSearchParams('q=a'), { page: 2 }).toString()).toBe('q=a&page=2');
    expect(applyPatch(new URLSearchParams('q=a&page=2'), { page: 1 }).toString()).toBe('q=a');
    expect(applyPatch(new URLSearchParams('sort=title'), { sort: 'relevance' }).toString()).toBe(
      '',
    );
  });

  it('removes a category with an empty value and keeps params it does not own', () => {
    const next = applyPatch(new URLSearchParams('category=Books&utm=x'), { category: '' });
    expect(next.toString()).toBe('utm=x');
  });

  it('clears every filter and the page', () => {
    const next = clearedParams(new URLSearchParams('q=a&category=Books&sort=title&page=2&utm=x'));
    expect(next.toString()).toBe('utm=x');
  });

  it('reports active filters but not the page', () => {
    expect(hasActiveFilters(parse('page=2'))).toBe(false);
    expect(hasActiveFilters(parse('q=a'))).toBe(true);
    expect(hasActiveFilters(parse('sort=title'))).toBe(true);
  });
});
