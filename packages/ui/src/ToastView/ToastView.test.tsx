import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ToastView } from './ToastView';

describe('ToastView', () => {
  it('shows the kind and message to assistive technology', () => {
    render(<ToastView kind="success" message="Added to cart" />);
    expect(screen.getByRole('button').textContent).toContain('Success: Added to cart');
  });

  it('is dismissed by click', () => {
    const onDismiss = vi.fn();
    render(<ToastView kind="error" message="Oops" onDismiss={onDismiss} />);
    fireEvent.click(screen.getByRole('button'));
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('keeps onDismiss even if an untyped onClick is passed', () => {
    const onDismiss = vi.fn();
    const onClick = vi.fn();
    const untyped = { onClick } as object;
    render(<ToastView kind="info" message="Hi" onDismiss={onDismiss} {...untyped} />);
    fireEvent.click(screen.getByRole('button'));
    expect(onDismiss).toHaveBeenCalledOnce();
    expect(onClick).not.toHaveBeenCalled();
  });
});
