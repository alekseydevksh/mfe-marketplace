import type { RemoteModules } from '@mp/contracts/remotes';

import { createCatalogHandlers } from '../mocks/handlers';

/** `catalog/mocks`: the handlers the shell registers in its one worker (design.md 3.3, 6.4). */
export const handlers: RemoteModules['catalog/mocks']['handlers'] = createCatalogHandlers();
