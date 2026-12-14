import { type OrderCreated, OrderCreatedSchema } from '../api/orders';

/** Where the confirmation page finds the order after the cart was cleared. Per tab, on purpose. */
export const LAST_ORDER_KEY = 'mp:cart:last-order';

export function saveLastOrder(order: OrderCreated): void {
  try {
    sessionStorage.setItem(LAST_ORDER_KEY, JSON.stringify(order));
  } catch {
    // Storage can be blocked. The confirmation then shows the order id only.
  }
}

/** The saved order, only if it is the one in the URL. Anything else is treated as unknown. */
export function readLastOrder(orderId: string): OrderCreated | undefined {
  try {
    const raw = sessionStorage.getItem(LAST_ORDER_KEY);
    if (raw === null) return undefined;
    const parsed = OrderCreatedSchema.safeParse(JSON.parse(raw));
    return parsed.success && parsed.data.orderId === orderId ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}
