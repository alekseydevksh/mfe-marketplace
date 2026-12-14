/** URL search params of the catalog list (catalog spec, URL-driven state). */

export const SORT_OPTIONS = [
  { value: 'relevance', label: 'Relevance' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'rating', label: 'Rating' },
  { value: 'title', label: 'Title A to Z' },
] as const;

export type SortValue = (typeof SORT_OPTIONS)[number]['value'];

export const DEFAULT_SORT: SortValue = 'relevance';

export interface CatalogParams {
  q: string;
  category: string;
  sort: SortValue;
  /** 1-based. */
  page: number;
}

/** The keys this module owns. Other params in the URL are left alone. */
const OWNED_KEYS = ['q', 'category', 'sort', 'page'] as const;

function isSortValue(value: string | null): value is SortValue {
  return SORT_OPTIONS.some((option) => option.value === value);
}

/** Reads the params. Anything invalid falls back to the default instead of failing. */
export function parseCatalogParams(search: URLSearchParams): CatalogParams {
  const sort = search.get('sort');
  const rawPage = search.get('page') ?? '';
  const page = /^\d+$/.test(rawPage) ? Number.parseInt(rawPage, 10) : 1;
  return {
    q: search.get('q')?.trim() ?? '',
    category: search.get('category') ?? '',
    sort: isSortValue(sort) ? sort : DEFAULT_SORT,
    page: Number.isSafeInteger(page) && page >= 1 ? page : 1,
  };
}

/** True when a filter (not the page) differs from the default. */
export function hasActiveFilters(params: CatalogParams): boolean {
  return params.q !== '' || params.category !== '' || params.sort !== DEFAULT_SORT;
}

/**
 * The search params after applying `patch`. A patch without `page` resets the page to 1
 * ("changing a filter resets page"). Defaults are left out so URLs stay short and shareable.
 */
export function applyPatch(
  current: URLSearchParams,
  patch: Partial<CatalogParams>,
): URLSearchParams {
  const merged: CatalogParams = {
    ...parseCatalogParams(current),
    ...patch,
    page: patch.page ?? 1,
  };
  const next = new URLSearchParams(current);
  for (const key of OWNED_KEYS) next.delete(key);
  if (merged.q) next.set('q', merged.q);
  if (merged.category) next.set('category', merged.category);
  if (merged.sort !== DEFAULT_SORT) next.set('sort', merged.sort);
  if (merged.page > 1) next.set('page', String(merged.page));
  return next;
}

/** The search params with every filter and the page removed ("Clear filters"). */
export function clearedParams(current: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(current);
  for (const key of OWNED_KEYS) next.delete(key);
  return next;
}
