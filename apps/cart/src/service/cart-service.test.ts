import {
  configureContracts,
  type ContractViolation,
  emit,
  type EventPayload,
  on,
} from '@mp/contracts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { type CartStore, createCartStore } from '../store/cart-store';
import { createCartService } from './cart-service';

const product = {
  productId: 'p1',
  title: 'Item',
  unitPriceCents: 2500,
  imageUrl: '/x.png',
  quantity: 2,
};

let store: CartStore;
let updates: EventPayload<'cart:updated'>[];
let violations: ContractViolation[];
let stopListening: () => void;
let dispose: () => void;

beforeEach(() => {
  localStorage.clear();
  store = createCartStore();
  updates = [];
  violations = [];
  configureContracts({ onInvalid: (violation) => violations.push(violation) });
  stopListening = on('cart:updated', (payload) => updates.push(payload));
  dispose = createCartService(store).init();
  updates.length = 0; // ignore the initial publish
});

afterEach(() => {
  dispose();
  stopListening();
  configureContracts();
});

describe('Event bridge', () => {
  it('Add: a valid cart:add updates the store and dispatches cart:updated with totals', () => {
    emit('cart:add', product);
    expect(store.getState().items).toHaveLength(1);
    expect(updates).toEqual([{ items: [product], totalQuantity: 2, subtotalCents: 5000 }]);
  });

  it('Add: a second add increments the line and publishes once', () => {
    emit('cart:add', product);
    emit('cart:add', product);
    expect(updates.at(-1)?.totalQuantity).toBe(4);
    expect(updates).toHaveLength(2);
  });

  it('Invalid event: a cart:add with a negative price changes nothing and is reported', () => {
    window.dispatchEvent(
      new CustomEvent('mp:cart:add', { detail: { v: 1, ...product, unitPriceCents: -1 } }),
    );
    expect(store.getState().items).toEqual([]);
    expect(updates).toEqual([]);
    expect(violations).toHaveLength(1);
    expect(violations[0]?.event).toBe('cart:add');
  });

  it('cart:remove removes the line and publishes', () => {
    emit('cart:add', product);
    emit('cart:remove', { productId: 'p1' });
    expect(store.getState().items).toEqual([]);
    expect(updates.at(-1)?.totalQuantity).toBe(0);
  });

  it('Snapshot: cart:snapshot-request replies with cart:updated of the current state', () => {
    emit('cart:add', product);
    updates.length = 0;
    emit('cart:snapshot-request', {});
    expect(updates).toEqual([{ items: [product], totalQuantity: 2, subtotalCents: 5000 }]);
  });

  it('publishes the persisted cart on init, for listeners that started earlier', () => {
    dispose();
    store.getState().add({ ...product, quantity: 1 });
    updates.length = 0;
    dispose = createCartService(store).init();
    expect(updates).toHaveLength(1);
    expect(updates[0]?.totalQuantity).toBe(1);
  });
});

describe('Service lifecycle', () => {
  it('Service lifecycle: events are handled after init and ignored after dispose', () => {
    emit('cart:add', product);
    expect(store.getState().items).toHaveLength(1);

    dispose();
    updates.length = 0;
    emit('cart:add', product);
    emit('cart:snapshot-request', {});
    expect(store.getState().items[0]?.quantity).toBe(2);
    expect(updates).toEqual([]);
  });

  it('dispose also stops the storage listener', () => {
    dispose();
    const other = createCartStore();
    other.getState().add({ ...product, quantity: 4 });
    window.dispatchEvent(new StorageEvent('storage', { key: 'mp:cart:v1' }));
    expect(store.getState().items).toEqual([]);
  });
});

describe('Persistence and cross-tab sync', () => {
  it('Two tabs: a storage event from another tab updates this cart and publishes', async () => {
    const otherTab = createCartStore();
    otherTab.getState().add({ ...product, quantity: 3 });
    window.dispatchEvent(new StorageEvent('storage', { key: 'mp:cart:v1' }));
    await Promise.resolve();
    expect(store.getState().items[0]?.quantity).toBe(3);
    expect(updates.at(-1)?.totalQuantity).toBe(3);
  });

  it('ignores storage events for other keys', async () => {
    const otherTab = createCartStore();
    otherTab.getState().add(product);
    window.dispatchEvent(new StorageEvent('storage', { key: 'something-else' }));
    await Promise.resolve();
    expect(store.getState().items).toEqual([]);
  });
});
