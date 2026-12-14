import type { CartItem } from '@mp/contracts';
import { beforeEach, describe, expect, it } from 'vitest';

import { CART_STORAGE_KEY, createCartStore } from './cart-store';

const item = (quantity = 1, productId = 'p1'): CartItem => ({
  productId,
  title: 'Item',
  unitPriceCents: 500,
  imageUrl: '/x.png',
  quantity,
});

beforeEach(() => {
  localStorage.clear();
});

describe('Cart state rules', () => {
  it('adds a new line', () => {
    const store = createCartStore();
    store.getState().add(item(2));
    expect(store.getState().items).toEqual([item(2)]);
  });

  it('Add again: an existing product increments its line', () => {
    const store = createCartStore();
    store.getState().add(item(1));
    store.getState().add(item(2));
    expect(store.getState().items).toHaveLength(1);
    expect(store.getState().items[0]?.quantity).toBe(3);
  });

  it('Clamp: a line with quantity 9 plus 5 more is 10', () => {
    const store = createCartStore();
    store.getState().add(item(9));
    store.getState().add(item(5));
    expect(store.getState().items[0]?.quantity).toBe(10);
  });

  it('setQuantity clamps to 1..10 and a quantity below 1 removes the line', () => {
    const store = createCartStore();
    store.getState().add(item(1));
    store.getState().setQuantity('p1', 50);
    expect(store.getState().items[0]?.quantity).toBe(10);
    store.getState().setQuantity('p1', 0);
    expect(store.getState().items).toEqual([]);
  });

  it('remove and clear', () => {
    const store = createCartStore();
    store.getState().add(item(1, 'a'));
    store.getState().add(item(1, 'b'));
    store.getState().remove('a');
    expect(store.getState().items.map((line) => line.productId)).toEqual(['b']);
    store.getState().clear();
    expect(store.getState().items).toEqual([]);
  });
});

describe('Persistence and cross-tab sync', () => {
  it('persists under mp:cart:v1 and rehydrates in a new store', () => {
    createCartStore().getState().add(item(2));
    expect(localStorage.getItem(CART_STORAGE_KEY)).toContain('"p1"');
    expect(createCartStore().getState().items).toEqual([item(2)]);
  });

  it('Two tabs: rehydrating picks up what another tab wrote', async () => {
    const tabA = createCartStore();
    const tabB = createCartStore();
    tabA.getState().add(item(3));
    expect(tabB.getState().items).toEqual([]);
    await tabB.persist.rehydrate();
    expect(tabB.getState().items).toEqual([item(3)]);
  });

  it('drops invalid lines from storage instead of breaking', () => {
    localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify({
        state: { items: [item(1), { productId: 'bad', unitPriceCents: -5 }, 'junk'] },
        version: 0,
      }),
    );
    expect(createCartStore().getState().items).toEqual([item(1)]);
  });
});
