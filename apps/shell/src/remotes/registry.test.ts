import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const runtime = vi.hoisted(() => ({ init: vi.fn(), registerRemotes: vi.fn() }));
vi.mock('@module-federation/enhanced/runtime', () => runtime);

import {
  parseRemoteRegistry,
  registerRemotesFromRegistry,
  resetRegistryForTests,
} from './registry';

function mockRemotesJson(body: unknown, ok = true): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve({ ok, status: ok ? 200 : 500, json: () => Promise.resolve(body) })),
  );
}

describe('Runtime remote registry', () => {
  beforeEach(() => {
    resetRegistryForTests();
    runtime.init.mockClear();
    runtime.registerRemotes.mockClear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('Changing a remote URL: registers whatever manifest URL remotes.json lists', async () => {
    mockRemotesJson({
      header: { manifest: 'https://cdn.example/header-v2/mf-manifest.json' },
      catalog: { manifest: 'http://localhost:3002/mf-manifest.json' },
    });

    await registerRemotesFromRegistry();

    expect(runtime.registerRemotes).toHaveBeenCalledWith([
      { name: 'header', entry: 'https://cdn.example/header-v2/mf-manifest.json' },
      { name: 'catalog', entry: 'http://localhost:3002/mf-manifest.json' },
    ]);
  });

  it('is read without cache and runs once for many callers', async () => {
    mockRemotesJson({ header: { manifest: 'http://localhost:3001/mf-manifest.json' } });

    await Promise.all([registerRemotesFromRegistry(), registerRemotesFromRegistry()]);

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith('/remotes.json', { cache: 'no-store' });
    expect(runtime.init).toHaveBeenCalledTimes(1);
  });

  it('does not cache a failure, so a later call retries', async () => {
    mockRemotesJson({}, false);
    await expect(registerRemotesFromRegistry()).rejects.toThrow('HTTP 500');

    mockRemotesJson({ header: { manifest: 'http://localhost:3001/mf-manifest.json' } });
    await expect(registerRemotesFromRegistry()).resolves.toBeUndefined();
  });

  it('rejects a malformed registry', () => {
    expect(() => parseRemoteRegistry([])).toThrow('must be an object');
  });

  it('skips a malformed entry with a warning and keeps the healthy remotes', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const registry = parseRemoteRegistry({
      header: { manifest: 'http://localhost:3001/mf-manifest.json' },
      cart: { manifest: '' },
    });

    expect(registry).toEqual({ header: { manifest: 'http://localhost:3001/mf-manifest.json' } });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"cart"'));
    warn.mockRestore();
  });

  it('ignores unknown remote names', () => {
    expect(parseRemoteRegistry({ other: { manifest: 'x' } })).toEqual({});
  });
});
