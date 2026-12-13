import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { configureContracts, emit } from './index';
import { useEvent } from './react';

function Listener({ onToast }: { onToast: (message: string) => void }) {
  useEvent('ui:toast', (payload) => onToast(payload.message));
  return null;
}

describe('useEvent', () => {
  afterEach(() => configureContracts());

  it('calls the latest handler and unsubscribes on unmount', () => {
    const first = vi.fn();
    const second = vi.fn();
    const view = render(<Listener onToast={first} />);

    act(() => emit('ui:toast', { kind: 'info', message: 'one' }));
    view.rerender(<Listener onToast={second} />);
    act(() => emit('ui:toast', { kind: 'info', message: 'two' }));
    view.unmount();
    act(() => emit('ui:toast', { kind: 'info', message: 'three' }));

    expect(first).toHaveBeenCalledExactlyOnceWith('one');
    expect(second).toHaveBeenCalledExactlyOnceWith('two');
  });
});
