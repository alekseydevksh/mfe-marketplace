import { render, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { CatalogRoutes } from './CatalogRoutes';
import { MOCK_STORAGE_KEY } from './mocks/mock-mode';
import { createCatalogQueryClient } from './query-client';
import { Standalone } from './standalone';
import { server } from './test-server';

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  localStorage.clear();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

describe('CatalogRoutes', () => {
  // Scenario: Standalone (catalog spec, Exposed modules). Starting the real dev server is a manual check.
  it('Standalone: the product list works against the catalog own mocks in a memory router', async () => {
    render(<Standalone />);
    expect(await screen.findByRole('heading', { name: 'Catalog' })).toBeTruthy();
    expect(await screen.findByText('Aurora LED Desk Lamp')).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(12);
  });

  it('renders under any mount path, like /catalog/* in the shell', async () => {
    const router = createMemoryRouter([{ path: '/catalog/*', element: <CatalogRoutes /> }], {
      initialEntries: ['/catalog'],
    });
    render(<RouterProvider router={router} />);
    expect(await screen.findByText('Aurora LED Desk Lamp')).toBeTruthy();
  });

  // Scenario: API error (catalog spec, Async states). Also covered in list/ProductListPage.test.tsx.
  it('API error: mp:mock=error shows an error state and Retry fetches again', async () => {
    localStorage.setItem(MOCK_STORAGE_KEY, 'error');
    render(<Standalone />);
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Could not load products');

    localStorage.removeItem(MOCK_STORAGE_KEY);
    alert.querySelector('button')?.click();
    expect(await screen.findByText('Aurora LED Desk Lamp')).toBeTruthy();
  });

  it('keeps the loaded list when a later refetch fails', async () => {
    const client = createCatalogQueryClient();
    const router = createMemoryRouter(
      [{ path: '/catalog/*', element: <CatalogRoutes client={client} /> }],
      {
        initialEntries: ['/catalog'],
      },
    );
    render(<RouterProvider router={router} />);
    expect(await screen.findByText('Aurora LED Desk Lamp')).toBeTruthy();

    localStorage.setItem(MOCK_STORAGE_KEY, 'error');
    await client.refetchQueries();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('Aurora LED Desk Lamp')).toBeTruthy();
  });

  // Scenario: Invalid response (catalog spec, Data access)
  it('Invalid response: broken data shows the error state, not broken UI', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.use(
      http.get('/api/products', () =>
        HttpResponse.json({ items: [{ id: 'x' }], total: 1, page: 1, pageSize: 12 }),
      ),
    );
    render(<Standalone />);
    expect((await screen.findByRole('alert')).textContent).toContain('Could not load products');
  });
});
