import type { RemoteModules } from '@mp/contracts/remotes';

import { createCartHandlers } from '../mocks/handlers';

/** `cart/mocks`: the cart owns `POST /api/orders` (mock-api spec, Ownership and placement). */
export const handlers: RemoteModules['cart/mocks']['handlers'] = createCartHandlers();
