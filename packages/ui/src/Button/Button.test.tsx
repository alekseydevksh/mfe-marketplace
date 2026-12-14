import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Button } from './Button';

describe('Button', () => {
  it('is type=button by default and calls onClick', () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Add</Button>);
    const button = screen.getByRole('button', { name: 'Add' });
    expect(button.getAttribute('type')).toBe('button');
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('is busy and disabled while loading', () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Pay
      </Button>,
    );
    const button = screen.getByRole('button', { name: /Pay/ });
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect((button as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('keeps its accessible name while loading and has no nested status region', () => {
    render(<Button loading>Add to cart</Button>);
    expect(screen.getByRole('button', { name: 'Add to cart' })).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
  });
});
