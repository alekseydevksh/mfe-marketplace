import '@mp/ui/reset.css';
import '@mp/ui/tokens.css';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';

import { initCartService, reportCartUnavailable } from './cart/init-cart-service';
import { publishCartStore } from './cart/publish-cart-store';
import { setupContracts } from './contracts-setup';
import { mocksEnabled, startMocks } from './mocks/start-mocks';
import { initSentry } from './observability/sentry';
import { registerRemotesFromRegistry } from './remotes/registry';
import { createAppRouter } from './router';

// Sentry first, so errors during start-up are captured. A no-op without a DSN.
initSentry({
  PUBLIC_SENTRY_DSN: import.meta.env.PUBLIC_SENTRY_DSN,
  PUBLIC_SENTRY_ENV: import.meta.env.PUBLIC_SENTRY_ENV,
  PUBLIC_APP_VERSION: import.meta.env.PUBLIC_APP_VERSION,
});
setupContracts();
// Start fetching `remotes.json` now. A failure is not fatal: each RemoteBoundary shows an error
// with Retry and loading a remote waits for the same registration.
registerRemotesFromRegistry().catch((error: unknown) => {
  console.warn('[shell] could not register remotes', error);
});

async function main(): Promise<void> {
  const container = document.getElementById('root');
  if (!container) {
    throw new Error('Missing #root element in index.html');
  }

  // The worker must run before the first request, so mocks start before the first render.
  if (mocksEnabled(import.meta.env.PUBLIC_ENABLE_MOCKS)) {
    await startMocks().catch((error: unknown) => {
      console.warn('[shell] could not start mocks', error);
    });
  }

  // The cart service must listen before any route can emit `cart:add` (design.md gotcha 9).
  // If the cart remote is down the shell continues without it.
  const cart = await initCartService();
  await publishCartStore();
  // EXPERIMENT (Step 19, variant 1): one QueryClient for every remote.
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 30_000, refetchOnWindowFocus: false } },
  });

  createRoot(container).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={createAppRouter()} />
      </QueryClientProvider>
    </StrictMode>,
  );

  // The toast host listens only once it is mounted, so report after the first paint.
  if (cart.status === 'unavailable') {
    setTimeout(reportCartUnavailable, 0);
  }
}

main().catch((error: unknown) => {
  console.error('[shell] failed to start', error);
});
