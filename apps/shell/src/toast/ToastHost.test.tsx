import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TOAST_DURATION_MS, ToastHost } from './ToastHost';

function dispatchToast(detail: unknown): void {
  act(() => {
    window.dispatchEvent(new CustomEvent('mp:ui:toast', { detail }));
  });
}

describe('Toast host', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('Toast from a remote: a valid ui:toast shows its message and kind, then disappears after 4 seconds', () => {
    render(<ToastHost />);

    dispatchToast({ v: 1, kind: 'success', message: 'Added to cart' });

    expect(screen.getByText('Added to cart')).toBeTruthy();
    expect(screen.getByText(/Success:/)).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(TOAST_DURATION_MS - 1);
    });
    expect(screen.queryByText('Added to cart')).not.toBeNull();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.queryByText('Added to cart')).toBeNull();
  });

  it('renders toasts inside an aria-live polite region', () => {
    const { container } = render(<ToastHost />);

    expect(container.querySelector('[aria-live="polite"]')).not.toBeNull();
  });

  it('dismisses a toast when it is clicked', () => {
    render(<ToastHost />);
    dispatchToast({ v: 1, kind: 'info', message: 'Hello' });

    act(() => {
      screen.getByRole('button', { name: /Hello/ }).click();
    });

    expect(screen.queryByText('Hello')).toBeNull();
  });

  it('drops an invalid ui:toast event and reports it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    render(<ToastHost />);

    dispatchToast({ v: 1, kind: 'loud', message: 'Nope' });

    expect(screen.queryByText('Nope')).toBeNull();
    expect(warn).toHaveBeenCalled();
  });
});
