import type { EventPayload } from '@mp/contracts';
import { configureContracts, on } from '@mp/contracts';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createCartService } from '../service/cart-service';
import { type CartStore, createCartStore } from '../store/cart-store';
import { CartPage } from './CartPage';

const backpack = {
  productId: 'p1',
  title: 'Trail Backpack',
  unitPriceCents: 4000,
  imageUrl: '/p1.png',
  quantity: 1,
};
const bottle = { ...backpack, productId: 'p2', title: 'Steel Bottle', unitPriceCents: 1500 };

let store: CartStore;

/** The amount of a line total, without its screen-reader prefix. */
function lineTotal(title: string): string | undefined {
  const prefix = `Line total for ${title}: `;
  return screen
    .getByText(prefix.trim(), { exact: false })
    .parentElement?.textContent?.replace(prefix, '');
}

function renderCart() {
  return render(
    <MemoryRouter initialEntries={['/cart']}>
      <CartPage store={store} />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  localStorage.clear();
  store = createCartStore();
  configureContracts({});
});

afterEach(() => {
  localStorage.clear();
});

describe('CartPage', () => {
  it('shows an empty state with a link to the catalog', () => {
    renderCart();
    expect(screen.getByText('Your cart is empty.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Browse the catalog' }).getAttribute('href')).toBe(
      '/catalog',
    );
    expect(screen.queryByRole('button', { name: 'Checkout' })).toBeNull();
  });

  it('lists lines with unit price, line total and summary in currency', () => {
    store.getState().add({ ...backpack, quantity: 2 });
    renderCart();
    const list = screen.getByRole('list', { name: 'Cart items' });
    expect(within(list).getByRole('link', { name: 'Trail Backpack' })).toBeTruthy();
    expect(within(list).getByText('$40.00', { exact: false })).toBeTruthy();
    expect(lineTotal('Trail Backpack')).toBe('$80.00');
    expect(screen.getByRole('button', { name: 'Checkout' })).toBeTruthy();
  });

  it('charges shipping below the threshold and shows what is missing (9999)', () => {
    store.getState().add({ ...backpack, unitPriceCents: 9999 });
    renderCart();
    const summary = screen.getByRole('region', { name: 'Order summary' });
    expect(within(summary).getByText('$99.99')).toBeTruthy(); // subtotal
    expect(within(summary).getByText('$7.50')).toBeTruthy(); // shipping
    expect(within(summary).getByText('$107.49')).toBeTruthy(); // total
    expect(screen.getByRole('status').textContent).toBe('Add $0.01 more for free shipping.');
  });

  it('ships free at exactly the threshold (10000)', () => {
    store.getState().add({ ...backpack, unitPriceCents: 10000 });
    renderCart();
    const summary = screen.getByRole('region', { name: 'Order summary' });
    expect(within(summary).getByText('Free')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('Your order ships free.');
  });

  it('keeps the stepper within 1 and 10', () => {
    store.getState().add({ ...backpack, quantity: 10 });
    renderCart();
    const increase = screen.getByRole('button', { name: 'Increase quantity' });
    expect((increase as HTMLButtonElement).disabled).toBe(true);
    const decrease = screen.getByRole('button', { name: 'Decrease quantity' });
    fireEvent.click(decrease);
    expect(store.getState().items[0]?.quantity).toBe(9);
    fireEvent.keyDown(screen.getByRole('spinbutton'), { key: 'Home' });
    expect(store.getState().items[0]?.quantity).toBe(1);
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Decrease quantity' }).disabled,
    ).toBe(true);
  });

  it('updates totals when the quantity changes', () => {
    store.getState().add(backpack);
    renderCart();
    fireEvent.click(screen.getByRole('button', { name: 'Increase quantity' }));
    expect(lineTotal('Trail Backpack')).toBe('$80.00');
  });

  it('Remove: updates totals and dispatches cart:updated', () => {
    store.getState().add(backpack);
    store.getState().add(bottle);
    const updates: EventPayload<'cart:updated'>[] = [];
    const stop = on('cart:updated', (payload) => updates.push(payload));
    const dispose = createCartService(store).init();
    updates.length = 0;

    renderCart();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Trail Backpack' }));

    expect(screen.queryByRole('link', { name: 'Trail Backpack' })).toBeNull();
    expect(lineTotal('Steel Bottle')).toBe('$15.00');
    expect(updates).toHaveLength(1);
    expect(updates[0]?.subtotalCents).toBe(1500);
    dispose();
    stop();
  });

  it('removing the last line shows the empty state', () => {
    store.getState().add(backpack);
    renderCart();
    fireEvent.click(screen.getByRole('button', { name: /Remove/ }));
    expect(screen.getByText('Your cart is empty.')).toBeTruthy();
  });

  it('Clear cart empties the store', () => {
    store.getState().add(backpack);
    store.getState().add(bottle);
    renderCart();
    fireEvent.click(screen.getByRole('button', { name: 'Clear cart' }));
    expect(store.getState().items).toEqual([]);
    expect(screen.getByText('Your cart is empty.')).toBeTruthy();
  });

  it('Checkout navigates to /cart/checkout', () => {
    store.getState().add(backpack);
    render(
      <MemoryRouter initialEntries={['/cart']}>
        <Routes>
          <Route path="/cart" element={<CartPage store={store} />} />
          <Route path="/cart/checkout" element={<p>Checkout page</p>} />
        </Routes>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Checkout' }));
    expect(screen.getByText('Checkout page')).toBeTruthy();
  });

  it('reflects lines added after it was rendered', () => {
    renderCart();
    act(() => {
      store.getState().add(backpack);
    });
    expect(screen.getByRole('link', { name: 'Trail Backpack' })).toBeTruthy();
  });
});
