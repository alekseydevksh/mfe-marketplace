import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';

/** One client per remote, never shared with other remotes (design.md D10, 6.3). */
export function createCatalogQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // The error state has its own Retry button, so a failed request is shown at once.
        retry: false,
        staleTime: 30_000,
        refetchOnWindowFocus: false,
      },
    },
  });
}

/** Owns the catalog's `QueryClient` for as long as the catalog is mounted. */
export function CatalogQueryProvider({
  children,
  client,
}: {
  children: ReactNode;
  client?: QueryClient;
}) {
  const [ownClient] = useState(() => client ?? createCatalogQueryClient());
  return <QueryClientProvider client={ownClient}>{children}</QueryClientProvider>;
}
