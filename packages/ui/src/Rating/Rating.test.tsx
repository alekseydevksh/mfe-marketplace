import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Rating } from './Rating';

describe('Rating', () => {
  it('has an accessible label with the value', () => {
    render(<Rating value={4.5} />);
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe('Rated 4.5 out of 5');
  });

  it('clamps values outside the range', () => {
    render(<Rating value={9} />);
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe('Rated 5.0 out of 5');
  });

  it('does not break on NaN, zero or invalid max', () => {
    const { rerender } = render(<Rating value={Number.NaN} />);
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe('Rated 0.0 out of 5');
    rerender(<Rating value={3} max={0} />);
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe('Rated 1.0 out of 1');
    rerender(<Rating value={3} max={-1} />);
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe('Rated 1.0 out of 1');
    rerender(<Rating value={2} max={2.5} />);
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe('Rated 2.0 out of 2');
  });
});
