import { useMemo } from 'react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { CatalogRoutes } from './CatalogRoutes';

/** Bare page used when the catalog runs alone (catalog spec, Standalone). */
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
