import type { RemoteModules } from '@mp/contracts/remotes';

import { CatalogRoutes } from '../CatalogRoutes';

/** `catalog/Routes`: the public surface of this remote (design.md 3.3). */
const routesModule: RemoteModules['catalog/Routes'] = { default: CatalogRoutes };

export default routesModule.default;
