import type { CartItem } from '@mp/contracts';
import { useMemo } from 'react';
import { useStore } from 'zustand';

import { type CartStore, cartStore } from '../store/cart-store';
import { type CartTotals, computeTotals } from '../store/pricing';

export interface UseCart {
  items: CartItem[];
  totals: CartTotals;
  setQuantity: (productId: string, quantity: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
}

/** The cart UI reads and writes the store directly, not through events (cart spec, Cart page). */
export function useCart(store: CartStore = cartStore): UseCart {
  const items = useStore(store, (state) => state.items);
  const totals = useMemo(() => computeTotals(items), [items]);
  const { setQuantity, remove, clear } = store.getState();
  return { items, totals, setQuantity, remove, clear };
}
