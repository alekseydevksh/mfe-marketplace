import { useMemo } from 'react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { CatalogRoutes } from './CatalogRoutes';

/**
 * Bare page used when the catalog runs alone (catalog spec, Standalone).
 * Touched only to prove that a change in the catalog redeploys the catalog alone (Step 21).
 */
export function Standalone({ initialPath = '/catalog' }: { initialPath?: string }) {
  const router = useMemo(
    () =>
      createMemoryRouter([{ path: '/catalog/*', element: <CatalogRoutes /> }], {
        initialEntries: [initialPath],
      }),
    [initialPath],
  );
  return <RouterProvider router={router} />;
}
