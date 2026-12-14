import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MAX_TOASTS, TOAST_DURATION_MS, ToastHost } from './ToastHost';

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

  it('stacks at most 3 toasts and drops the oldest first', () => {
    render(<ToastHost />);

    for (const n of [1, 2, 3, 4]) dispatchToast({ v: 1, kind: 'info', message: `Toast ${n}` });

    expect(MAX_TOASTS).toBe(3);
    expect(screen.queryByText('Toast 1')).toBeNull();
    expect(screen.getAllByRole('button', { name: /Toast \d/ })).toHaveLength(3);
    expect(screen.getByText('Toast 4')).toBeTruthy();
  });

  it('pauses the auto-dismiss timer while hovered and resumes with the remaining time', () => {
    render(<ToastHost />);
    dispatchToast({ v: 1, kind: 'info', message: 'Hover me' });
    const toast = screen.getByRole('button', { name: /Hover me/ });

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    fireEvent.mouseEnter(toast);
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(screen.queryByText('Hover me')).not.toBeNull();

    fireEvent.mouseLeave(toast);
    act(() => {
      vi.advanceTimersByTime(999);
    });
    expect(screen.queryByText('Hover me')).not.toBeNull();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.queryByText('Hover me')).toBeNull();
  });

  it('stays paused while focused even after the mouse leaves, and does not live longer than 4 seconds in total', () => {
    render(<ToastHost />);
    dispatchToast({ v: 1, kind: 'info', message: 'Keyboard' });
    const toast = screen.getByRole('button', { name: /Keyboard/ });

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    fireEvent.mouseEnter(toast);
    fireEvent.focus(toast);
    fireEvent.mouseLeave(toast);
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(screen.queryByText('Keyboard')).not.toBeNull();

    fireEvent.blur(toast);
    act(() => {
      vi.advanceTimersByTime(2999);
    });
    expect(screen.queryByText('Keyboard')).not.toBeNull();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.queryByText('Keyboard')).toBeNull();
  });
});
