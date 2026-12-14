import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';

import { AppLayout } from './layout/AppLayout';
import { NotFoundPage } from './pages/NotFoundPage';
import { PlaceholderPage } from './pages/Placeholder';
import { RemoteBoundary, type RemoteLoader } from './remotes/RemoteBoundary';

/** Route table. Shared with tests, which run it in a memory router. */
export function createAppRoutes(options: { loadRemote?: RemoteLoader } = {}): RouteObject[] {
  return [
    {
      path: '/',
      element: <AppLayout loadRemote={options.loadRemote} />,
      children: [
        { index: true, element: <Navigate to="/catalog" replace /> },
        // The cart remote replaces its placeholder in Step 12.
        {
          path: 'catalog/*',
          element: <RemoteBoundary id="catalog/Routes" load={options.loadRemote} />,
        },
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
