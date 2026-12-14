import { type CartItem, CartItemSchema, MAX_QUANTITY } from '@mp/contracts';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Mutate } from 'zustand/vanilla';
import { createStore, type StoreApi } from 'zustand/vanilla';

/** localStorage key of the cart (design.md 3.8). The suffix is the schema version. */
export const CART_STORAGE_KEY = 'mp:cart:v1';

export interface CartState {
  items: CartItem[];
  /** Adds a line, or increments an existing one. Quantity is clamped to 1..10. */
  add: (item: CartItem) => void;
  /** Sets a line quantity, clamped to 1..10. A quantity below 1 removes the line. */
  setQuantity: (productId: string, quantity: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
}

export type CartStore = Mutate<StoreApi<CartState>, [['zustand/persist', unknown]]>;

function clamp(quantity: number): number {
  return Math.min(MAX_QUANTITY, Math.max(1, Math.trunc(quantity)));
}

/** Keeps only valid lines, so corrupt or hand-edited storage cannot break the cart. */
function validItems(value: unknown): CartItem[] {
  if (!Array.isArray(value)) return [];
  const items: CartItem[] = [];
  for (const candidate of value as unknown[]) {
    const parsed = CartItemSchema.safeParse(candidate);
    if (parsed.success && !items.some((item) => item.productId === parsed.data.productId)) {
      items.push(parsed.data);
    }
  }
  return items;
}

/**
 * Creates a cart store persisted under `mp:cart:v1`. A factory so tests get a fresh store.
 * The cart state is private to this remote (design.md 6.3): other apps see it only through
 * the `cart:updated` event.
 */
export function createCartStore(storage: () => Storage = () => localStorage): CartStore {
  return createStore<CartState>()(
    persist(
      (set) => ({
        items: [],
        add: (item) => {
          set((state) => {
            const existing = state.items.find((line) => line.productId === item.productId);
            return existing
              ? {
                  items: state.items.map((line) =>
                    line === existing
                      ? { ...line, quantity: clamp(line.quantity + item.quantity) }
                      : line,
                  ),
                }
              : { items: [...state.items, { ...item, quantity: clamp(item.quantity) }] };
          });
        },
        setQuantity: (productId, quantity) => {
          set((state) => ({
            items:
              quantity < 1
                ? state.items.filter((line) => line.productId !== productId)
                : state.items.map((line) =>
                    line.productId === productId ? { ...line, quantity: clamp(quantity) } : line,
                  ),
          }));
        },
        remove: (productId) => {
          set((state) => ({ items: state.items.filter((line) => line.productId !== productId) }));
        },
        clear: () => {
          set({ items: [] });
        },
      }),
      {
        name: CART_STORAGE_KEY,
        storage: createJSONStorage(storage),
        partialize: (state) => ({ items: state.items }),
        merge: (persisted, current) => ({
          ...current,
          items: validItems((persisted as { items?: unknown } | undefined)?.items),
        }),
      },
    ),
  );
}

/** The cart of the running app. */
export const cartStore = createCartStore();
