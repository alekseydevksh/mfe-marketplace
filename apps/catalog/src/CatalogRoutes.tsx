import type { QueryClient } from '@tanstack/react-query';
import { Route, Routes } from 'react-router';

import { ProductDetailPage } from './detail/ProductDetailPage';
import { ProductListPage } from './list/ProductListPage';
import { CatalogQueryProvider } from './query-client';

/**
 * The catalog's sub-routes, relative to the path it is mounted on (`/catalog/*`).
 * Owns its `QueryClient`, so it works the same in the shell and standalone.
 */
export function CatalogRoutes({ client }: { client?: QueryClient } = {}) {
  return (
    <CatalogQueryProvider client={client}>
      <Routes>
        <Route index element={<ProductListPage />} />
        <Route path=":productId" element={<ProductDetailPage />} />
        <Route path="*" element={<p>Page not found.</p>} />
      </Routes>
    </CatalogQueryProvider>
  );
}
