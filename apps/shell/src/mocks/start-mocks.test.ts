import type { MocksModule } from '@mp/contracts/remotes';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { type MockRemoteName, mocksEnabled, type MockWorker, startMocks } from './start-mocks';

afterEach(() => vi.restoreAllMocks());

function fakeWorker() {
  const calls: string[] = [];
  const used: unknown[] = [];
  const worker: MockWorker = {
    start: vi.fn<MockWorker['start']>(() => {
      calls.push('start');
      return Promise.resolve();
    }),
    use: vi.fn<MockWorker['use']>((...handlers) => {
      calls.push('use');
      used.push(...handlers);
    }),
  };
  return { worker, calls, used };
}

const catalogHandler = http.get('/api/products', () => HttpResponse.json([]));
const cartHandler = http.post('/api/orders', () => HttpResponse.json({}));
const mocks: Record<MockRemoteName, MocksModule> = {
  catalog: { handlers: [catalogHandler] },
  cart: { handlers: [cartHandler] },
};

describe('startMocks', () => {
  // Scenario: One worker (mock-api spec, Ownership and placement). The real service worker is a manual check.
  it('One worker: starts a single worker first, then registers the handlers of every remote in it', async () => {
    const { worker, calls, used } = fakeWorker();
    const createWorker = vi.fn(() => Promise.resolve(worker));

    const registered = await startMocks({
      createWorker,
      loadMocks: (remote) => Promise.resolve(mocks[remote]),
    });

    expect(createWorker).toHaveBeenCalledOnce();
    expect(worker.start).toHaveBeenCalledOnce();
    expect(calls[0]).toBe('start');
    expect(registered.sort()).toEqual(['cart', 'catalog']);
    expect(used).toEqual(expect.arrayContaining([catalogHandler, cartHandler]));
  });

  it('serves the worker script from the shell public folder', async () => {
    const { worker } = fakeWorker();
    await startMocks({
      createWorker: () => Promise.resolve(worker),
      loadMocks: () => Promise.resolve({ handlers: [] }),
    });
    expect(worker.start).toHaveBeenCalledWith(
      expect.objectContaining({ serviceWorker: { url: '/mockServiceWorker.js' } }),
    );
  });

  it('skips a remote that is down with a console warning and keeps the others', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { worker, used } = fakeWorker();

    const registered = await startMocks({
      createWorker: () => Promise.resolve(worker),
      loadMocks: (remote) =>
        remote === 'cart'
          ? Promise.reject(new Error('cart is down'))
          : Promise.resolve(mocks[remote]),
    });

    expect(registered).toEqual(['catalog']);
    expect(used).toEqual([catalogHandler]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('cart'), expect.any(Error));
  });

  it('skips a remote that does not answer in time, so the page is not blocked', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { worker } = fakeWorker();

    const registered = await startMocks({
      createWorker: () => Promise.resolve(worker),
      loadMocks: (remote) =>
        remote === 'catalog'
          ? new Promise<MocksModule>(() => undefined)
          : Promise.resolve(mocks[remote]),
      timeoutMs: 20,
    });

    expect(registered).toEqual(['cart']);
  });
});

describe('startMocks: slow or stuck parts', () => {
  it('registers the handlers of a slow remote when it answers late', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const { worker, used } = fakeWorker();
    let answer: (m: MocksModule) => void = () => undefined;

    const registered = await startMocks({
      createWorker: () => Promise.resolve(worker),
      loadMocks: (remote) =>
        remote === 'catalog'
          ? new Promise<MocksModule>((resolve) => (answer = resolve))
          : Promise.resolve(mocks[remote]),
      timeoutMs: 20,
    });
    expect(registered).toEqual(['cart']);
    expect(used).not.toContain(catalogHandler);

    answer(mocks.catalog);
    await vi.waitFor(() => expect(used).toContain(catalogHandler));
  });

  it('gives up on a worker that never starts, so the shell can still render', async () => {
    const worker: MockWorker = { start: () => new Promise(() => undefined), use: vi.fn() };
    await expect(
      startMocks({
        createWorker: () => Promise.resolve(worker),
        loadMocks: () => Promise.resolve({ handlers: [] }),
        timeoutMs: 20,
      }),
    ).rejects.toThrow(/timed out/);
  });

  it('reports registered remotes in a fixed order', async () => {
    const { worker } = fakeWorker();
    const registered = await startMocks({
      createWorker: () => Promise.resolve(worker),
      loadMocks: (remote) => Promise.resolve(mocks[remote]),
    });
    expect(registered).toEqual(['catalog', 'cart']);
  });
});

describe('mocksEnabled', () => {
  it('is on by default and for "true", off only for "false"', () => {
    expect(mocksEnabled(undefined)).toBe(true);
    expect(mocksEnabled('true')).toBe(true);
    expect(mocksEnabled('')).toBe(true);
    expect(mocksEnabled('false')).toBe(false);
    expect(mocksEnabled('FALSE')).toBe(false);
  });
});
