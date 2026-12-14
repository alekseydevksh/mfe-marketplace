import { type CartItem, emit, on } from '@mp/contracts';

import { type CartStore, cartStore } from '../store/cart-store';
import { subtotalCents, totalQuantity as sumQuantity } from '../store/pricing';

function snapshot(items: CartItem[]) {
  return { items, totalQuantity: sumQuantity(items), subtotalCents: subtotalCents(items) };
}

/**
 * Creates the headless service (cart spec, Event bridge; design.md D11). `init()` registers every
 * subscription and returns one dispose function that removes them all.
 * Events are validated by `on`; an invalid one is dropped and reported through `onInvalid`.
 */
export function createCartService(store: CartStore = cartStore): { init: () => () => void } {
  return {
    init() {
      const publish = (): void => {
        emit('cart:updated', snapshot(store.getState().items));
      };

      const unsubscribers = [
        on('cart:add', (item) => {
          // `on` strips nothing but `v`, so the payload is already a CartItem.
          store.getState().add(item);
        }),
        on('cart:remove', ({ productId }) => {
          store.getState().remove(productId);
        }),
        on('cart:snapshot-request', publish),
        // Every change publishes once: events above, the cart UI, and rehydration from another tab.
        store.subscribe((state, previous) => {
          if (state.items !== previous.items) publish();
        }),
      ];

      // Another tab wrote the cart. `localStorage` does not notify the tab that wrote.
      const onStorage = (event: StorageEvent): void => {
        if (event.key === store.persist.getOptions().name) void store.persist.rehydrate();
      };
      window.addEventListener('storage', onStorage);

      // Listeners that started before the cart (the header) get the persisted state at once.
      publish();

      return () => {
        unsubscribers.forEach((unsubscribe) => {
          unsubscribe();
        });
        window.removeEventListener('storage', onStorage);
      };
    },
  };
}
