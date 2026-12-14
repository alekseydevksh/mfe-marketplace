import { queryOptions } from '@tanstack/react-query';

import { fetchProduct } from '../api/client';

/** One product by id. The catalog client does not retry; the page has its own Retry button. */
export function productQuery(id: string) {
  return queryOptions({
    queryKey: ['product', id],
    queryFn: ({ signal }) => fetchProduct(id, signal),
  });
}
