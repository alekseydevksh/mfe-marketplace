import { loadRemoteModule } from '../remotes/load-remote-module';

/** EXPERIMENT (Step 19, variant 1): the shell loads the cart store and hands it to other remotes. */
export async function publishCartStore(): Promise<void> {
  try {
    const { cartStore } = await loadRemoteModule('cart/CartStore');
    (globalThis as { __mpCartStore?: unknown }).__mpCartStore = cartStore;
  } catch (error) {
    console.warn('[shell] cart store unavailable', error);
  }
}
