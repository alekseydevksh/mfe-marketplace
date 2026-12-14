import type { RemoteModules } from '@mp/contracts/remotes';

import { CartRoutes } from '../CartRoutes';

/** `cart/Routes`: the public surface of this remote (design.md 3.3). */
const routesModule: RemoteModules['cart/Routes'] = { default: CartRoutes };

export default routesModule.default;
