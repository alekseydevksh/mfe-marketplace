import '@mp/ui/reset.css';
import '@mp/ui/tokens.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { createCartService } from './service/cart-service';
import { Standalone } from './standalone';

const container = document.getElementById('root');
if (!container) {
  throw new Error('Missing #root element in index.html');
}

// Alone, there is no shell to start the service, so the cart does it itself.
createCartService().init();

createRoot(container).render(
  <StrictMode>
    <Standalone />
  </StrictMode>,
);
