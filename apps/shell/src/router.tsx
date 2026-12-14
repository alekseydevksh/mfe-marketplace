import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';

import { AppLayout } from './layout/AppLayout';
import { NotFoundPage } from './pages/NotFoundPage';
import { PlaceholderPage } from './pages/Placeholder';

/** Route table. Shared with tests, which run it in a memory router. */
export function createAppRoutes(): RouteObject[] {
  return [
    {
      path: '/',
      element: <AppLayout />,
      children: [
        { index: true, element: <Navigate to="/catalog" replace /> },
        // Replaced by the `catalog` and `cart` remotes in Steps 9 and 12.
        { path: 'catalog/*', element: <PlaceholderPage title="Catalog" /> },
        { path: 'cart/*', element: <PlaceholderPage title="Cart" /> },
        { path: 'about', element: <PlaceholderPage title="About" /> },
        { path: '*', element: <NotFoundPage /> },
      ],
    },
  ];
}

export function createAppRouter() {
  return createBrowserRouter(createAppRoutes());
}
