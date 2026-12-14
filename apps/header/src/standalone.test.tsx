import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Standalone } from './standalone';

describe('Standalone mode', () => {
  it('Standalone development: renders the header and search navigates the memory router', () => {
    render(<Standalone />);

    expect(screen.getByRole('navigation', { name: 'Main' })).toBeTruthy();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'lamp' } });
    fireEvent.submit(screen.getByRole('search'));

    expect(screen.getByText('/catalog?q=lamp')).toBeTruthy();
  });
});
