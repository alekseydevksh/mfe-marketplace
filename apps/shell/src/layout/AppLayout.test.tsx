import type { ComponentModule } from '@mp/contracts/remotes';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, useLocation } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { describe, expect, it } from 'vitest';

import { createAppRoutes } from '../router';

const fakeHeader: ComponentModule = { default: () => <nav aria-label="Main">Fake header</nav> };
function FakeCatalog() {
  const { pathname } = useLocation();
  return <h1>Catalog at {pathname}</h1>;
}
const fakeCatalog: ComponentModule = { default: FakeCatalog };
function FakeCart() {
  const { pathname } = useLocation();
  return <h1>Cart at {pathname}</h1>;
}
const fakeCart: ComponentModule = { default: FakeCart };
const fakeRemotes: Record<string, ComponentModule> = {
  'catalog/Routes': fakeCatalog,
  'cart/Routes': fakeCart,
};

function renderAt(path: string) {
  const router = createMemoryRouter(
    createAppRoutes({
      loadRemote: (id) => Promise.resolve(fakeRemotes[id] ?? fakeHeader),
    }),
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

describe('Layout and landmarks', () => {
  it('Skip link: the first focusable element is "Skip to content" and it moves focus to main', () => {
    renderAt('/catalog');

    const focusable = document.querySelector<HTMLElement>('a[href], button, input, [tabindex="0"]');
    const skipLink = screen.getByRole('link', { name: 'Skip to content' });
    expect(focusable).toBe(skipLink);

    fireEvent.click(skipLink);
    expect(document.activeElement).toBe(screen.getByRole('main'));
  });

  it('renders header, main and footer landmarks', () => {
    renderAt('/catalog');

    expect(screen.getByRole('banner')).toBeTruthy();
    expect(screen.getByRole('main')).toBeTruthy();
    expect(screen.getByRole('contentinfo')).toBeTruthy();
  });
});

describe('Routing', () => {
  it('Root redirect: opening / ends on /catalog and shows the catalog', async () => {
    const router = renderAt('/');

    expect(router.state.location.pathname).toBe('/catalog');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Catalog at /catalog' }),
    ).toBeTruthy();
  });

  it('Catalog route: /catalog/* renders the catalog remote inside the layout', async () => {
    renderAt('/catalog/aurora-led-desk-lamp');

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Catalog at /catalog/aurora-led-desk-lamp',
      }),
    ).toBeTruthy();
    expect(screen.getByRole('banner')).toBeTruthy();
    expect(screen.getByRole('contentinfo')).toBeTruthy();
  });

  it('Unknown path: Not Found is shown inside the normal layout', () => {
    renderAt('/does-not-exist');

    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeTruthy();
    expect(screen.getByRole('banner')).toBeTruthy();
    expect(screen.getByRole('contentinfo')).toBeTruthy();
  });

  it('deep link /about renders the About page', () => {
    renderAt('/about');

    expect(screen.getByRole('heading', { level: 1, name: 'About' })).toBeTruthy();
  });

  it('deep link /cart/checkout renders the cart remote', async () => {
    renderAt('/cart/checkout');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Cart at /cart/checkout' }),
    ).toBeTruthy();
  });

  it('Focus after navigation: going from the catalog to the cart moves focus to the cart heading', async () => {
    const router = renderAt('/catalog');
    await screen.findByRole('heading', { name: 'Catalog at /catalog' });

    await act(() => router.navigate('/cart'));

    const heading = await screen.findByRole('heading', { name: 'Cart at /cart' });
    await waitFor(() => {
      expect(document.activeElement).toBe(heading);
    });
  });

  it('does not move focus when only the search params change', async () => {
    const router = renderAt('/catalog');
    await screen.findByRole('heading', { name: 'Catalog at /catalog' });
    const skipLink = screen.getByText('Skip to content');
    skipLink.focus();

    await act(() => router.navigate('/catalog?q=lamp'));

    expect(document.activeElement).toBe(skipLink);
  });

  it('hands focus to the real heading when a remote replaces a placeholder heading', async () => {
    const router = renderAt('/catalog');
    await screen.findByRole('heading', { name: 'Catalog at /catalog' });

    await act(() => router.navigate('/cart'));
    const heading = await screen.findByRole('heading', { name: 'Cart at /cart' });
    const replacement = document.createElement('h1');
    replacement.textContent = 'Replaced';
    act(() => {
      heading.replaceWith(replacement);
    });

    await waitFor(() => {
      expect(document.activeElement).toBe(replacement);
    });
  });
});
