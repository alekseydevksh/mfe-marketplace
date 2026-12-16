import { configureContracts, emit, on } from '@mp/contracts';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { createCartHandlers } from '../mocks/handlers';
import { MOCK_STORAGE_KEY } from '../mocks/mock-mode';
import { type CartStore, createCartStore } from '../store/cart-store';
import { CheckoutPage } from './CheckoutPage';
import { ConfirmationPage } from './ConfirmationPage';
import { LAST_ORDER_KEY } from './last-order';

const server = setupServer(
  ...createCartHandlers({ wait: () => Promise.resolve(), newOrderId: () => 'MP-TEST01' }),
);
beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
afterAll(() => {
  server.close();
});

const backpack = {
  productId: 'p1',
  title: 'Trail Backpack',
  unitPriceCents: 4000,
  imageUrl: '/p1.png',
  quantity: 2,
};

let store: CartStore;
let toasts: { kind: string; message: string }[];
let stopToasts: () => void;

function Where() {
  return <output data-testid="location">{useLocation().pathname}</output>;
}

function renderCheckout() {
  return render(
    <MemoryRouter initialEntries={['/cart/checkout']}>
      <Where />
      <Routes>
        <Route path="/cart" element={<p>Cart page</p>} />
        <Route path="/cart/checkout" element={<CheckoutPage store={store} />} />
        <Route path="/cart/confirmation/:orderId" element={<ConfirmationPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

function fill(label: string, value: string): void {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function fillValid(): void {
  fill('Full name', 'Ada Lovelace');
  fill('Email', 'ada@example.com');
  fill('Shipping address', '1 Analytical Way, London');
}

function submit(): void {
  fireEvent.click(screen.getByRole('button', { name: /place order/i }));
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  store = createCartStore();
  store.getState().add(backpack);
  configureContracts({});
  toasts = [];
  stopToasts = on('ui:toast', (toast) => toasts.push(toast));
});

afterEach(() => {
  stopToasts();
  server.resetHandlers();
  localStorage.clear();
  sessionStorage.clear();
});

describe('CheckoutPage', () => {
  it('redirects to /cart when the cart is empty', () => {
    store.getState().clear();
    renderCheckout();
    expect(screen.getByText('Cart page')).toBeTruthy();
    expect(screen.getByTestId('location').textContent).toBe('/cart');
  });

  it('Validation: an invalid email is announced for the email field and no request is sent', async () => {
    let requests = 0;
    server.use(
      http.post('/api/orders', () => {
        requests += 1;
        return HttpResponse.json({}, { status: 500 });
      }),
    );
    renderCheckout();
    fill('Full name', 'Ada Lovelace');
    fill('Email', 'not-an-email');
    fill('Shipping address', '1 Analytical Way, London');
    submit();

    const email = screen.getByLabelText('Email');
    const error = await screen.findByText('Enter a valid email address.');
    expect(error.getAttribute('role')).toBe('alert');
    expect(email.getAttribute('aria-invalid')).toBe('true');
    expect(email.getAttribute('aria-describedby')).toBe(error.id);
    expect(document.activeElement).toBe(email);
    expect(screen.getByLabelText('Full name').getAttribute('aria-invalid')).toBe('false');
    expect(requests).toBe(0);
  });

  it('shows an error for every empty field', async () => {
    renderCheckout();
    submit();
    expect(await screen.findByText('Enter your name.')).toBeTruthy();
    expect(screen.getByText('Enter your email.')).toBeTruthy();
    expect(screen.getByText('Enter your full address.')).toBeTruthy();
  });

  it('Success: clears the cart, shows the confirmation with id and total, and emits a toast', async () => {
    renderCheckout();
    fillValid();
    submit();

    expect(await screen.findByRole('heading', { name: 'Thank you for your order' })).toBeTruthy();
    expect(screen.getByTestId('location').textContent).toBe('/cart/confirmation/MP-TEST01');
    expect(screen.getByText('MP-TEST01')).toBeTruthy();
    // 2 x 4000 = 8000, plus 750 shipping.
    expect(screen.getByText(/\$87\.50/)).toBeTruthy();
    expect(store.getState().items).toEqual([]);
    expect(toasts).toEqual([{ kind: 'success', message: 'Order MP-TEST01 placed. Thank you!' }]);
  });

  it('disables the form and the submit button while the request is pending', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.post('/api/orders', async () => {
        await gate;
        return HttpResponse.json({ orderId: 'MP-SLOW', totalCents: 8750 }, { status: 201 });
      }),
    );
    renderCheckout();
    fillValid();
    submit();

    const button = await screen.findByRole('button', { name: /placing order/i });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByLabelText<HTMLInputElement>('Email').disabled).toBe(true);
    release();
    await screen.findByRole('heading', { name: 'Thank you for your order' });
  });

  it('API failure: a 500 shows an error with Retry and keeps the cart', async () => {
    localStorage.setItem(MOCK_STORAGE_KEY, 'error');
    renderCheckout();
    fillValid();
    submit();

    const alert = await screen.findByText('We could not place your order. Your cart is unchanged.');
    expect(alert).toBeTruthy();
    expect(store.getState().items).toHaveLength(1);
    expect(toasts).toEqual([]);

    // Retry succeeds once the API recovers.
    localStorage.removeItem(MOCK_STORAGE_KEY);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('heading', { name: 'Thank you for your order' })).toBeTruthy();
    expect(store.getState().items).toEqual([]);
  });

  it('API 422: field errors from the server are shown on the fields', async () => {
    server.use(
      http.post('/api/orders', () =>
        HttpResponse.json({ errors: { email: 'Email already used.' } }, { status: 422 }),
      ),
    );
    renderCheckout();
    fillValid();
    submit();

    expect(await screen.findByText('Email already used.')).toBeTruthy();
    expect(screen.getByLabelText('Email').getAttribute('aria-invalid')).toBe('true');
    expect(store.getState().items).toHaveLength(1);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: /place order/i }).disabled).toBe(
      false,
    );
  });

  it('treats an unreadable 201 body as a failure and keeps the cart', async () => {
    server.use(http.post('/api/orders', () => HttpResponse.json({ nope: true }, { status: 201 })));
    renderCheckout();
    fillValid();
    submit();
    expect(await screen.findByRole('button', { name: 'Retry' })).toBeTruthy();
    expect(store.getState().items).toHaveLength(1);
  });
});

describe('CheckoutPage review fixes', () => {
  it('Retry validates the form again when a field was edited into an invalid state', async () => {
    localStorage.setItem(MOCK_STORAGE_KEY, 'error');
    renderCheckout();
    fillValid();
    submit();
    await screen.findByRole('button', { name: 'Retry' });

    fill('Email', 'broken');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Enter a valid email address.')).toBeTruthy();
    expect(store.getState().items).toHaveLength(1);
  });

  it('a 422 without field errors shows the failure message with Retry', async () => {
    server.use(
      http.post('/api/orders', () =>
        HttpResponse.json({ errors: { items: 'bad' } }, { status: 422 }),
      ),
    );
    renderCheckout();
    fillValid();
    submit();
    expect(await screen.findByRole('button', { name: 'Retry' })).toBeTruthy();
  });

  it('leaving the page while the order is pending does not clear the cart or toast', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.post('/api/orders', async () => {
        await gate;
        return HttpResponse.json({ orderId: 'MP-LATE', totalCents: 1 }, { status: 201 });
      }),
    );
    const view = renderCheckout();
    fillValid();
    submit();
    await screen.findByRole('button', { name: /placing order/i });
    view.unmount();
    release();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(store.getState().items).toHaveLength(1);
    expect(toasts).toEqual([]);
  });
});

describe('ConfirmationPage', () => {
  function renderConfirmation(orderId: string) {
    return render(
      <MemoryRouter initialEntries={[`/cart/confirmation/${orderId}`]}>
        <Routes>
          <Route path="/cart/confirmation/:orderId" element={<ConfirmationPage />} />
        </Routes>
      </MemoryRouter>,
    );
  }

  it('degrades gracefully on reload: shows the id without a total when nothing is stored', () => {
    renderConfirmation('MP-GONE');
    expect(screen.getByText('MP-GONE')).toBeTruthy();
    expect(screen.getByText(/no longer available in this tab/)).toBeTruthy();
    expect(screen.queryByText(/Total paid/)).toBeNull();
  });

  it('ignores a stored order that is not the one in the URL', () => {
    sessionStorage.setItem(
      LAST_ORDER_KEY,
      JSON.stringify({ orderId: 'MP-OTHER', totalCents: 100 }),
    );
    renderConfirmation('MP-GONE');
    expect(screen.queryByText(/Total paid/)).toBeNull();
  });

  it('ignores corrupt stored data', () => {
    sessionStorage.setItem(LAST_ORDER_KEY, '{not json');
    renderConfirmation('MP-GONE');
    expect(screen.getByText('MP-GONE')).toBeTruthy();
    expect(screen.queryByText(/Total paid/)).toBeNull();
  });

  it('shows the total when the stored order matches', async () => {
    sessionStorage.setItem(LAST_ORDER_KEY, JSON.stringify({ orderId: 'MP-1', totalCents: 12345 }));
    renderConfirmation('MP-1');
    await waitFor(() => {
      expect(screen.getByText(/\$123\.45/)).toBeTruthy();
    });
  });
});

describe('CheckoutPage session', () => {
  function signIn(name: string): void {
    act(() => {
      emit('session:changed', { user: { id: 'u1', name } });
    });
  }

  it('Signed-in user: session:changed pre-fills the name', () => {
    renderCheckout();
    expect(screen.getByLabelText<HTMLInputElement>('Full name').value).toBe('');

    signIn('Demo Shopper');

    expect(screen.getByLabelText<HTMLInputElement>('Full name').value).toBe('Demo Shopper');
  });

  it('Late page: asks for the current user on mount with session:snapshot-request', () => {
    const requests: Event[] = [];
    const listener = (event: Event) => {
      requests.push(event);
      emit('session:changed', { user: { id: 'u1', name: 'Demo Shopper' } });
    };
    window.addEventListener('mp:session:snapshot-request', listener);
    try {
      renderCheckout();
    } finally {
      window.removeEventListener('mp:session:snapshot-request', listener);
    }

    expect(requests).toHaveLength(1);
    expect(screen.getByLabelText<HTMLInputElement>('Full name').value).toBe('Demo Shopper');
  });

  it('Typed name wins: a later session:changed does not replace what the shopper typed', () => {
    renderCheckout();
    fill('Full name', 'Ada Lovelace');

    signIn('Demo Shopper');

    expect(screen.getByLabelText<HTMLInputElement>('Full name').value).toBe('Ada Lovelace');
  });

  it('Sign out on the page: the pre-filled name stays, the form is unchanged', () => {
    renderCheckout();
    signIn('Demo Shopper');

    act(() => {
      emit('session:changed', { user: null });
    });

    expect(screen.getByLabelText<HTMLInputElement>('Full name').value).toBe('Demo Shopper');
  });

  it('Another sign-in later: the first pre-filled name is kept', () => {
    renderCheckout();
    signIn('Demo Shopper');

    signIn('Someone Else');

    expect(screen.getByLabelText<HTMLInputElement>('Full name').value).toBe('Demo Shopper');
  });

  it('Pre-fill clears a stale name error shown before the user signed in', async () => {
    renderCheckout();
    submit();
    expect(await screen.findByText('Enter your name.')).toBeTruthy();

    signIn('Demo Shopper');

    expect(screen.queryByText('Enter your name.')).toBeNull();
    expect(screen.getByText('Enter your email.')).toBeTruthy();
  });

  it('Signed out: session:changed with null leaves the form unchanged', () => {
    renderCheckout();
    act(() => {
      emit('session:changed', { user: null });
    });
    expect(screen.getByLabelText<HTMLInputElement>('Full name').value).toBe('');
  });
});
