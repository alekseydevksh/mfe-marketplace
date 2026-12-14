import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';

import { AppLayout } from './layout/AppLayout';
import { AboutPage } from './pages/AboutPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { RemoteBoundary, type RemoteLoader } from './remotes/RemoteBoundary';

/** Route table. Shared with tests, which run it in a memory router. */
export function createAppRoutes(options: { loadRemote?: RemoteLoader } = {}): RouteObject[] {
  return [
    {
      path: '/',
      element: <AppLayout loadRemote={options.loadRemote} />,
      children: [
        { index: true, element: <Navigate to="/catalog" replace /> },
        // The keys matter: both routes render a RemoteBoundary at the same position, so without
        // distinct keys React reuses one instance and keeps showing the previous remote.
        {
          path: 'catalog/*',
          element: (
            <RemoteBoundary key="catalog/Routes" id="catalog/Routes" load={options.loadRemote} />
          ),
        },
        {
          path: 'cart/*',
          element: <RemoteBoundary key="cart/Routes" id="cart/Routes" load={options.loadRemote} />,
        },
        { path: 'about', element: <AboutPage loadRemote={options.loadRemote} /> },
        { path: '*', element: <NotFoundPage /> },
      ],
    },
  ];
}

export function createAppRouter() {
  return createBrowserRouter(createAppRoutes());
}
