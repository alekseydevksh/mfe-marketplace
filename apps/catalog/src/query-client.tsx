import { QueryClient, QueryClientContext, QueryClientProvider } from '@tanstack/react-query';
import { type ReactNode, useContext, useState } from 'react';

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
  // EXPERIMENT (Step 19, variant 1): use the client of the host when there is one.
  const inherited = useContext(QueryClientContext);
  const [ownClient] = useState(() => client ?? createCatalogQueryClient());
  if (inherited && !client) return <>{children}</>;
  return <QueryClientProvider client={ownClient}>{children}</QueryClientProvider>;
}
