import type { ComponentModule } from '@mp/contracts/remotes';
import { fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { describe, expect, it } from 'vitest';

import { createAppRoutes } from '../router';

const fakeHeader: ComponentModule = { default: () => <nav aria-label="Main">Fake header</nav> };

function renderAt(path: string) {
  const router = createMemoryRouter(
    createAppRoutes({ loadRemote: () => Promise.resolve(fakeHeader) }),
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
  it('Root redirect: opening / ends on /catalog and shows the catalog', () => {
    const router = renderAt('/');

    expect(router.state.location.pathname).toBe('/catalog');
    expect(screen.getByRole('heading', { level: 1, name: 'Catalog' })).toBeTruthy();
  });

  it('Unknown path: Not Found is shown inside the normal layout', () => {
    renderAt('/does-not-exist');

    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeTruthy();
    expect(screen.getByRole('banner')).toBeTruthy();
    expect(screen.getByRole('contentinfo')).toBeTruthy();
  });

  it.each([
    ['/catalog/42', 'Catalog'],
    ['/cart/checkout', 'Cart'],
    ['/about', 'About'],
  ])('deep link %s renders the %s page', (path, title) => {
    renderAt(path);

    expect(screen.getByRole('heading', { level: 1, name: title })).toBeTruthy();
  });
});
