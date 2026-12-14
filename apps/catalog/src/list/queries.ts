import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import { fetchCategories, fetchProducts } from '../api/client';
import type { CatalogParams } from './params';

/** The key holds every param, so each combination is cached on its own (catalog spec, Data access). */
export function productsQuery(params: CatalogParams) {
  return queryOptions({
    queryKey: [
      'products',
      { q: params.q, category: params.category, sort: params.sort, page: params.page },
    ],
    queryFn: ({ signal }) =>
      fetchProducts(
        { q: params.q, category: params.category, sort: params.sort, page: params.page },
        signal,
      ),
    // Pagination keeps the previous page visible while the next one loads.
    placeholderData: keepPreviousData,
  });
}

export function categoriesQuery() {
  return queryOptions({
    queryKey: ['categories'],
    queryFn: ({ signal }) => fetchCategories(signal),
    staleTime: 5 * 60_000,
  });
}
