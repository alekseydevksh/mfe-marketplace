import { emit } from '@mp/contracts';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, useLocation } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Header } from './Header';

function Probe() {
  const { pathname, search } = useLocation();
  return <output data-testid="location">{pathname + search}</output>;
}

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: (
          <>
            <Header />
            <Probe />
          </>
        ),
      },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

function cartUpdated(totalQuantity: number): void {
  act(() => {
    emit('cart:updated', { items: [], totalQuantity, subtotalCents: 0 });
  });
}

const location = () => screen.getByTestId('location').textContent;

describe('Header navigation', () => {
  it('Nested route: Catalog is the current section on /catalog/some-product', () => {
    renderAt('/catalog/some-product');

    expect(screen.getByRole('link', { name: 'Catalog' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'Cart' }).getAttribute('aria-current')).toBeNull();
  });

  it('the logo links to /catalog', () => {
    renderAt('/cart');

    expect(screen.getByRole('link', { name: 'Marketplace' }).getAttribute('href')).toBe('/catalog');
  });
});

describe('Header search', () => {
  it('Search: typing "lamp" and pressing Enter goes to /catalog?q=lamp and drops other params', () => {
    renderAt('/catalog?category=Books&page=3');

    const input = screen.getByRole('searchbox');
    fireEvent.change(input, { target: { value: 'lamp' } });
    fireEvent.submit(screen.getByRole('search'));

    expect(location()).toBe('/catalog?q=lamp');
  });

  it('Prefill: opening /catalog?q=lamp shows "lamp" in the input', () => {
    renderAt('/catalog?q=lamp');

    expect(screen.getByRole<HTMLInputElement>('searchbox').value).toBe('lamp');
  });

  it('clearing the term and submitting removes q', () => {
    renderAt('/catalog?q=lamp');

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '' } });
    fireEvent.submit(screen.getByRole('search'));

    expect(location()).toBe('/catalog');
  });

  it('encodes special characters in the term', () => {
    renderAt('/catalog');

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'a&b c' } });
    fireEvent.submit(screen.getByRole('search'));

    expect(location()).toBe('/catalog?q=a%26b+c');
  });
});

describe('Header cart badge', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('is hidden when the cart is empty', () => {
    renderAt('/catalog');

    expect(screen.queryByText('0')).toBeNull();
    expect(screen.getByRole('link', { name: 'Cart' })).toBeTruthy();
  });

  it('Add to cart: a valid cart:updated with totalQuantity 3 shows 3', () => {
    renderAt('/catalog');

    cartUpdated(3);

    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Cart, 3 items' })).toBeTruthy();
  });

  it('uses the singular for one item', () => {
    renderAt('/catalog');

    cartUpdated(1);

    expect(screen.getByRole('link', { name: 'Cart, 1 item' })).toBeTruthy();
  });

  it('shows 99+ above 99 and hides again at 0', () => {
    renderAt('/catalog');

    cartUpdated(99);
    expect(screen.getByText('99')).toBeTruthy();
    cartUpdated(100);
    expect(screen.getByText('99+')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Cart, more than 99 items' })).toBeTruthy();
    cartUpdated(0);
    expect(screen.queryByText('99+')).toBeNull();
  });

  it('Reload: emits cart:snapshot-request on mount and shows the persisted quantity from the reply', () => {
    const requests: Event[] = [];
    const listener = (event: Event) => {
      requests.push(event);
      emit('cart:updated', { items: [], totalQuantity: 5, subtotalCents: 0 });
    };
    window.addEventListener('mp:cart:snapshot-request', listener);

    try {
      renderAt('/catalog');
    } finally {
      window.removeEventListener('mp:cart:snapshot-request', listener);
    }

    expect(requests).toHaveLength(1);
    expect(screen.getByText('5')).toBeTruthy();
  });

  it('ignores an invalid cart:updated event', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    renderAt('/catalog');

    act(() => {
      window.dispatchEvent(
        new CustomEvent('mp:cart:updated', { detail: { v: 1, totalQuantity: 'many' } }),
      );
    });

    expect(screen.getByRole('link', { name: 'Cart' })).toBeTruthy();
  });
});

describe('Header session control', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function sessionChanged(user: { id: string; name: string } | null): void {
    act(() => {
      emit('session:changed', { user });
    });
  }

  it('Signed out: shows Sign in', () => {
    renderAt('/catalog');

    expect(screen.getByRole('button', { name: 'Sign in' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull();
  });

  it('Sign in: pressing Sign in emits session:login-request, the name shows after session:changed', () => {
    const requests: Event[] = [];
    const listener = (event: Event) => requests.push(event);
    window.addEventListener('mp:session:login-request', listener);
    try {
      renderAt('/catalog');
      fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    } finally {
      window.removeEventListener('mp:session:login-request', listener);
    }
    expect(requests).toHaveLength(1);
    // Until the shell answers, the header still shows Sign in: it is driven only by events.
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeTruthy();

    sessionChanged({ id: 'u1', name: 'Ada Lovelace' });

    expect(screen.getByText('Ada Lovelace')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Sign in' })).toBeNull();
  });

  it('Sign out: pressing Sign out emits session:logout-request, Sign in is back after session:changed with null', () => {
    const requests: Event[] = [];
    const listener = (event: Event) => requests.push(event);
    window.addEventListener('mp:session:logout-request', listener);
    try {
      renderAt('/catalog');
      sessionChanged({ id: 'u1', name: 'Ada Lovelace' });
      fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    } finally {
      window.removeEventListener('mp:session:logout-request', listener);
    }
    expect(requests).toHaveLength(1);

    sessionChanged(null);

    expect(screen.getByRole('button', { name: 'Sign in' })).toBeTruthy();
    expect(screen.queryByText('Ada Lovelace')).toBeNull();
  });

  it('Reload: emits session:snapshot-request on mount and shows the user from the reply', () => {
    const requests: Event[] = [];
    const listener = (event: Event) => {
      requests.push(event);
      emit('session:changed', { user: { id: 'u1', name: 'Ada Lovelace' } });
    };
    window.addEventListener('mp:session:snapshot-request', listener);
    try {
      renderAt('/catalog');
    } finally {
      window.removeEventListener('mp:session:snapshot-request', listener);
    }

    expect(requests).toHaveLength(1);
    expect(screen.getByText('Ada Lovelace')).toBeTruthy();
  });

  it('ignores an invalid session:changed event', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    renderAt('/catalog');

    act(() => {
      window.dispatchEvent(
        new CustomEvent('mp:session:changed', { detail: { v: 1, user: { id: 'u1' } } }),
      );
    });

    expect(screen.getByRole('button', { name: 'Sign in' })).toBeTruthy();
  });
});
