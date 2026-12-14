import { type QueryClient, useQuery } from '@tanstack/react-query';
import { Route, Routes } from 'react-router';

import { fetchProducts } from './api/client';
import { CatalogQueryProvider } from './query-client';

/** Temporary body of `/catalog`: a list of titles. The grid, filters and pagination are Step 10. */
function ProductTitles() {
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['products', {}],
    queryFn: ({ signal }) => fetchProducts({}, signal),
  });

  if (isPending) return <p role="status">Loading products…</p>;
  if (error && !data) {
    return (
      <div role="alert">
        <p>Could not load products.</p>
        <button type="button" onClick={() => void refetch()}>
          Retry
        </button>
      </div>
    );
  }
  return (
    <section>
      <h1>Catalog</h1>
      <p>
        {data.total} products, page {data.page}
      </p>
      <ul>
        {data.items.map((product) => (
          <li key={product.id}>{product.title}</li>
        ))}
      </ul>
    </section>
  );
}

/**
 * The catalog's sub-routes, relative to the path it is mounted on (`/catalog/*`).
 * Owns its `QueryClient`, so it works the same in the shell and standalone.
 */
export function CatalogRoutes({ client }: { client?: QueryClient } = {}) {
  return (
    <CatalogQueryProvider client={client}>
      <Routes>
        <Route index element={<ProductTitles />} />
        <Route path="*" element={<p>Page not found.</p>} />
      </Routes>
    </CatalogQueryProvider>
  );
}
