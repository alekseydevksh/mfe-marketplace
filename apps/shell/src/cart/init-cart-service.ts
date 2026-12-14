import { emit } from '@mp/contracts';
import type { CartServiceModule } from '@mp/contracts/remotes';

import { loadRemoteModule } from '../remotes/load-remote-module';

/** A cart remote that does not answer in this time is skipped, so it cannot keep the shell blank. */
export const CART_SERVICE_TIMEOUT_MS = 5000;

export interface InitCartServiceOptions {
  /** Loads `cart/CartService`. Defaults to the Module Federation runtime. */
  load?: () => Promise<CartServiceModule>;
  timeoutMs?: number;
}

export type CartServiceResult =
  { status: 'ready'; dispose: () => void } | { status: 'unavailable'; error: unknown };

/**
 * Loads and starts `cart/CartService` (shell spec, Cart service bootstrap; design.md gotcha 9).
 * Await it before rendering routes, so a `cart:add` is never emitted before the service listens.
 * Never throws: when the cart is down the shell continues and the caller reports it with
 * `reportCartUnavailable`.
 */
export async function initCartService(
  options: InitCartServiceOptions = {},
): Promise<CartServiceResult> {
  const { load = () => loadRemoteModule('cart/CartService'), timeoutMs = CART_SERVICE_TIMEOUT_MS } =
    options;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        reject(new Error(`cart/CartService timed out after ${String(timeoutMs)} ms`));
      }, timeoutMs);
    });
    const service = await Promise.race([load(), timeout]);
    return { status: 'ready', dispose: service.init() };
  } catch (error: unknown) {
    console.warn('[shell] continuing without the cart service', error);
    return { status: 'unavailable', error };
  } finally {
    clearTimeout(timer);
  }
}

/** Non-blocking toast for a missing cart. Call it once the toast host is mounted. */
export function reportCartUnavailable(): void {
  emit('ui:toast', {
    kind: 'error',
    message: 'The cart is unavailable right now. Adding items will not work until it is back.',
  });
}
