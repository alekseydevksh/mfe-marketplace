import type { RemoteModules } from '@mp/contracts/remotes';

import { createCartService } from '../service/cart-service';

/** `cart/CartService`: headless module, `init()` returns a dispose function (design.md D11). */
const service: RemoteModules['cart/CartService'] = createCartService();

export const init = service.init.bind(service);
