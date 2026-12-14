import { emit, MAX_TOAST_LENGTH, type Product } from '@mp/contracts';

/**
 * Emits `cart:add` and then a success toast (catalog spec, Add to cart via events).
 * This is the catalog's only link to the cart, and it is a typed event, not an import.
 * Both events are validated by `emit`, so a bad payload throws in development.
 */
export function addToCart(product: Product, quantity: number): void {
  emit('cart:add', {
    productId: product.id,
    title: product.title,
    unitPriceCents: product.priceCents,
    imageUrl: product.imageUrl,
    quantity,
  });
  const message = `Added ${quantity > 1 ? `${String(quantity)} × ` : ''}${product.title} to your cart`;
  emit('ui:toast', {
    kind: 'success',
    message:
      message.length > MAX_TOAST_LENGTH ? `${message.slice(0, MAX_TOAST_LENGTH - 1)}…` : message,
  });
}
