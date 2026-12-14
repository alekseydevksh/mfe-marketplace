import type { CartItem } from '@mp/contracts';

/** Subtotal at or above this amount ships free (cart spec, Pricing). Integer cents. */
export const FREE_SHIPPING_THRESHOLD_CENTS = 10000;
/** Flat shipping below the threshold. Integer cents. */
export const SHIPPING_CENTS = 750;

export interface CartTotals {
  totalQuantity: number;
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  /** Cents still needed for free shipping, or 0 when already free or the cart is empty. */
  freeShippingRemainingCents: number;
}

export function lineTotalCents(item: CartItem): number {
  return item.unitPriceCents * item.quantity;
}

export function subtotalCents(items: readonly CartItem[]): number {
  return items.reduce((sum, item) => sum + lineTotalCents(item), 0);
}

export function totalQuantity(items: readonly CartItem[]): number {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}

/** 0 when the subtotal is at least the threshold, otherwise the flat rate. No tax. */
export function shippingCents(subtotal: number): number {
  return subtotal >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : SHIPPING_CENTS;
}

export function computeTotals(items: readonly CartItem[]): CartTotals {
  const subtotal = subtotalCents(items);
  const shipping = shippingCents(subtotal);
  return {
    totalQuantity: totalQuantity(items),
    subtotalCents: subtotal,
    shippingCents: shipping,
    totalCents: subtotal + shipping,
    freeShippingRemainingCents:
      items.length > 0 ? Math.max(0, FREE_SHIPPING_THRESHOLD_CENTS - subtotal) : 0,
  };
}
