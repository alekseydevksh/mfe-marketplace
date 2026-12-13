import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { configureContracts, ContractError, emit, on } from './index';

function dispatchRaw(name: string, detail: unknown): void {
  window.dispatchEvent(new CustomEvent(`mp:${name}`, { detail }));
}

const validAdd = {
  productId: 'p-1',
  title: 'Lamp',
  unitPriceCents: 1999,
  imageUrl: 'data:image/svg+xml,x',
  quantity: 2,
};

describe('events', () => {
  const onInvalid = vi.fn();

  beforeEach(() => {
    onInvalid.mockClear();
    configureContracts({ onInvalid });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    configureContracts();
    vi.restoreAllMocks();
  });

  describe('Scenario: Invalid emit in development', () => {
    it('throws a descriptive error and dispatches nothing', () => {
      vi.stubEnv('NODE_ENV', 'development');
      const handler = vi.fn();
      const off = on('cart:add', handler);

      expect(() => emit('cart:add', { ...validAdd, quantity: 0 })).toThrow(ContractError);
      expect(() => emit('cart:add', { ...validAdd, quantity: 0 })).toThrow(/cart:add/);
      expect(handler).not.toHaveBeenCalled();
      expect(onInvalid).not.toHaveBeenCalled();
      off();
    });
  });

  describe('Scenario: Invalid emit in production', () => {
    it('dispatches nothing and calls onInvalid', () => {
      vi.stubEnv('NODE_ENV', 'production');
      const handler = vi.fn();
      const off = on('cart:add', handler);

      expect(() => emit('cart:add', { ...validAdd, quantity: 0 })).not.toThrow();
      expect(handler).not.toHaveBeenCalled();
      expect(onInvalid).toHaveBeenCalledTimes(1);
      expect(onInvalid).toHaveBeenCalledWith(
        expect.objectContaining({
          event: 'cart:add',
          direction: 'emit',
          reason: 'invalid-payload',
        }),
      );
      off();
    });
  });

  describe('Scenario: Invalid receive', () => {
    it('does not call handlers and calls onInvalid', () => {
      const handler = vi.fn();
      const off = on('cart:add', handler);

      dispatchRaw('cart:add', { v: 1, quantity: 'many' });

      expect(handler).not.toHaveBeenCalled();
      expect(onInvalid).toHaveBeenCalledWith(
        expect.objectContaining({
          event: 'cart:add',
          direction: 'receive',
          reason: 'invalid-payload',
        }),
      );
      off();
    });

    it('rejects a detail without an envelope', () => {
      const handler = vi.fn();
      const off = on('cart:remove', handler);

      dispatchRaw('cart:remove', { productId: 'p-1' });
      dispatchRaw('cart:remove', null);

      expect(handler).not.toHaveBeenCalled();
      expect(onInvalid).toHaveBeenCalledTimes(2);
      expect(onInvalid).toHaveBeenCalledWith(
        expect.objectContaining({ reason: 'invalid-envelope' }),
      );
      off();
    });
  });

  describe('Scenario: Unconfigured', () => {
    it('logs with console.warn and does not throw in production', () => {
      configureContracts();
      vi.stubEnv('NODE_ENV', 'production');
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      const off = on('cart:add', vi.fn());

      expect(() => emit('cart:add', { ...validAdd, quantity: 0 })).not.toThrow();
      expect(() => dispatchRaw('cart:add', { v: 1 })).not.toThrow();

      expect(warn).toHaveBeenCalledTimes(2);
      off();
    });
  });

  describe('reporter failures', () => {
    it('does not throw out of emit or on when onInvalid throws in production', () => {
      vi.stubEnv('NODE_ENV', 'production');
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      configureContracts({
        onInvalid: () => {
          throw new Error('sentry down');
        },
      });
      const off = on('cart:add', vi.fn());

      expect(() => emit('cart:add', { ...validAdd, quantity: 0 })).not.toThrow();
      expect(() => dispatchRaw('cart:add', { v: 1 })).not.toThrow();
      expect(warn).toHaveBeenCalledTimes(2);
      off();
    });
  });

  describe('Scenario: Version mismatch', () => {
    it('treats an unknown v as invalid and reports it', () => {
      const handler = vi.fn();
      const off = on('cart:remove', handler);

      dispatchRaw('cart:remove', { v: 99, productId: 'p-1' });
      dispatchRaw('cart:remove', { v: '1', productId: 'p-1' });

      expect(handler).not.toHaveBeenCalled();
      expect(onInvalid).toHaveBeenCalledTimes(2);
      expect(onInvalid).toHaveBeenCalledWith(
        expect.objectContaining({ reason: 'unknown-version', version: 99 }),
      );
      off();
    });
  });

  describe('delivery', () => {
    it('delivers a valid payload with the envelope on the wire', () => {
      const handler = vi.fn();
      const raw = vi.fn();
      window.addEventListener('mp:cart:add', raw);
      const off = on('cart:add', handler);

      emit('cart:add', validAdd);

      expect(handler).toHaveBeenCalledWith(validAdd);
      expect((raw.mock.calls[0]?.[0] as CustomEvent).detail).toEqual({ v: 1, ...validAdd });
      window.removeEventListener('mp:cart:add', raw);
      off();
    });

    it('stops delivering after unsubscribe', () => {
      const handler = vi.fn();
      const off = on('cart:snapshot-request', handler);

      emit('cart:snapshot-request', {});
      off();
      emit('cart:snapshot-request', {});

      expect(handler).toHaveBeenCalledTimes(1);
    });

    it('strips unknown keys from received payloads', () => {
      const handler = vi.fn();
      const off = on('cart:remove', handler);

      dispatchRaw('cart:remove', { v: 1, productId: 'p-1', extra: true });

      expect(handler).toHaveBeenCalledWith({ productId: 'p-1' });
      off();
    });
  });
});

describe('emit payload type', () => {
  it('accepts only the payload of the current version', () => {
    // `pnpm typecheck` proves this: a payload of another shape does not compile.
    // @ts-expect-error `quantity` is required by the current version of cart:add
    const missing: Parameters<typeof emit<'cart:add'>>[1] = { productId: 'p-1' };
    void missing;
    expect(true).toBe(true);
  });
});
