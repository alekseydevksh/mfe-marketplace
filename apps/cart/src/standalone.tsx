import { useMemo } from 'react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { CartRoutes } from './CartRoutes';

/** Bare page used when the cart runs alone (cart spec, Exposed modules). */
export function Standalone({ initialPath = '/cart' }: { initialPath?: string }) {
  const router = useMemo(
    () =>
      createMemoryRouter([{ path: '/cart/*', element: <CartRoutes /> }], {
        initialEntries: [initialPath],
      }),
    [initialPath],
  );
  return <RouterProvider router={router} />;
}
