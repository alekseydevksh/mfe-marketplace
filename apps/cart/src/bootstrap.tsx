import '@mp/ui/reset.css';
import '@mp/ui/tokens.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { createCartService } from './service/cart-service';
import { Standalone } from './standalone';
import { startStandaloneWorker } from './standalone-worker';

const container = document.getElementById('root');
if (!container) {
  throw new Error('Missing #root element in index.html');
}

// The worker must be running before the first request, or the first fetch misses the mocks.
await startStandaloneWorker().catch((error: unknown) => {
  // Service workers can be unavailable (insecure origin, blocked storage). Render without mocks.
  console.warn('[cart] could not start the mock worker', error);
});

// Alone, there is no shell to start the service, so the cart does it itself.
createCartService().init();

createRoot(container).render(
  <StrictMode>
    <Standalone />
  </StrictMode>,
);
