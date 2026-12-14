import type { RemoteModules } from '@mp/contracts/remotes';
import { render, screen } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { describe, expect, it } from 'vitest';

import headerModule from './header';

describe('Exposed module', () => {
  it('Loaded by the shell: ./Header is a default-exported component matching the contract', () => {
    const contract: RemoteModules['header/Header'] = { default: headerModule };
    const Remote = contract.default;
    const router = createMemoryRouter([{ path: '*', element: <Remote /> }]);

    render(<RouterProvider router={router} />);

    expect(screen.getByRole('navigation', { name: 'Main' })).toBeTruthy();
  });
});
