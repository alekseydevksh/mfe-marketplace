import '@mp/ui/reset.css';
import '@mp/ui/tokens.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { Standalone } from './standalone';
import { startStandaloneWorker } from './standalone-worker';

async function main(): Promise<void> {
  const container = document.getElementById('root');
  if (!container) {
    throw new Error('Missing #root element in index.html');
  }
  // The worker must be running before the first request, or the first fetch misses the mocks.
  await startStandaloneWorker();
  createRoot(container).render(
    <StrictMode>
      <Standalone />
    </StrictMode>,
  );
}

void main();
