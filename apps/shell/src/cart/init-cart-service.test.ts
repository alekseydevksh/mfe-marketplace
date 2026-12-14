import { on } from '@mp/contracts';
import type { CartServiceModule } from '@mp/contracts/remotes';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { initCartService, reportCartUnavailable } from './init-cart-service';

afterEach(() => vi.restoreAllMocks());

describe('Cart service bootstrap', () => {
  it('Cart state on every page: init is called and the dispose function is returned', async () => {
    const dispose = vi.fn();
    const init = vi.fn(() => dispose);
    const module: CartServiceModule = { init };

    const result = await initCartService({ load: () => Promise.resolve(module) });

    expect(init).toHaveBeenCalledOnce();
    expect(result.status).toBe('ready');
    if (result.status === 'ready') result.dispose();
    expect(dispose).toHaveBeenCalledOnce();
  });

  it('Cart is down: resolves as unavailable instead of throwing', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const result = await initCartService({ load: () => Promise.reject(new Error('no manifest')) });
    expect(result.status).toBe('unavailable');
  });

  it('Cart is slow: gives up after the timeout', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const result = await initCartService({
      load: () => new Promise(() => undefined),
      timeoutMs: 10,
    });
    expect(result.status).toBe('unavailable');
  });

  it('Cart is down: a non-blocking error toast is emitted', () => {
    const toasts: string[] = [];
    const stop = on('ui:toast', (toast) => toasts.push(`${toast.kind}:${toast.message}`));
    reportCartUnavailable();
    stop();
    expect(toasts).toHaveLength(1);
    expect(toasts[0]).toMatch(/^error:/);
  });
});
