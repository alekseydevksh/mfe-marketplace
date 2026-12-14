import { setupServer } from 'msw/node';

import { createCatalogHandlers } from './mocks/handlers';

/** The catalog's real handlers in Node, without the artificial latency. */
export const server = setupServer(...createCatalogHandlers({ wait: () => Promise.resolve() }));
