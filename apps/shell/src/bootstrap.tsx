import '@mp/ui/reset.css';
import '@mp/ui/tokens.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';

import { setupContracts } from './contracts-setup';
import { registerRemotesFromRegistry } from './remotes/registry';
import { createAppRouter } from './router';

setupContracts();
// Start fetching `remotes.json` now. A failure is not fatal: each RemoteBoundary shows an error
// with Retry and loading a remote waits for the same registration.
registerRemotesFromRegistry().catch((error: unknown) => {
  console.warn('[shell] could not register remotes', error);
});

const container = document.getElementById('root');
if (!container) {
  throw new Error('Missing #root element in index.html');
}

createRoot(container).render(
  <StrictMode>
    <RouterProvider router={createAppRouter()} />
  </StrictMode>,
);
