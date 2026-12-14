import { emit } from '@mp/contracts';
import { useEvent } from '@mp/contracts/react';
import { Badge } from '@mp/ui';
import { useEffect, useState } from 'react';

import styles from './Header.module.css';

export const MAX_BADGE_COUNT = 99;

export function formatBadgeCount(count: number): string {
  return count > MAX_BADGE_COUNT ? `${MAX_BADGE_COUNT}+` : String(count);
}

/** Total cart quantity, driven only by `cart:updated` events (header spec, Cart badge). */
export function useCartQuantity(): number {
  const [quantity, setQuantity] = useState(0);
  useEvent('cart:updated', (payload) => setQuantity(payload.totalQuantity));
  // The listener is registered by `useEvent` before this effect runs (effects run in order),
  // so the reply to the request is not missed.
  useEffect(() => {
    emit('cart:snapshot-request', {});
  }, []);
  return quantity;
}

export function CartBadge({ quantity }: { quantity: number }) {
  if (quantity <= 0) return null;
  return (
    <Badge tone="primary" className={styles.badge}>
      <span aria-hidden="true">{formatBadgeCount(quantity)}</span>
    </Badge>
  );
}

/** Accessible name of the cart link: "Cart, 1 item", "Cart, 3 items", "Cart, more than 99 items". */
export function cartLabel(quantity: number): string {
  if (quantity <= 0) return 'Cart';
  if (quantity > MAX_BADGE_COUNT) return `Cart, more than ${MAX_BADGE_COUNT} items`;
  return `Cart, ${quantity} ${quantity === 1 ? 'item' : 'items'}`;
}
