import { useMemo } from 'react';
import { createMemoryRouter, useLocation } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { Header } from './Header';

function Page() {
  const location = useLocation();
  return (
    <>
      <Header />
      <p>
        Standalone page. Memory router location: <code>{location.pathname + location.search}</code>
      </p>
    </>
  );
}

/** Bare page used when the header runs alone (header spec, Standalone mode). */
export function Standalone({ initialPath = '/catalog' }: { initialPath?: string }) {
  const router = useMemo(
    () => createMemoryRouter([{ path: '*', element: <Page /> }], { initialEntries: [initialPath] }),
    [initialPath],
  );
  return <RouterProvider router={router} />;
}
