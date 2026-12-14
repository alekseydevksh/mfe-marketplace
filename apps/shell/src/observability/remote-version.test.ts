import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  getRemoteVersion,
  metaUrlFor,
  resetRemoteVersionCacheForTests,
  UNKNOWN_TTL_MS,
  UNKNOWN_VERSION,
  VERSION_TTL_MS,
} from './remote-version';

describe('remote version', () => {
  beforeEach(() => resetRemoteVersionCacheForTests());
  afterEach(() => vi.unstubAllGlobals());

  it('resolves a same-origin relative manifest against the page', () => {
    expect(metaUrlFor('/remotes/catalog/mf-manifest.json', 'https://shop.test/about')).toBe(
      'https://shop.test/remotes/catalog/meta.json',
    );
  });

  it('derives meta.json next to the manifest', () => {
    expect(metaUrlFor('https://catalog.example.com/mf-manifest.json')).toBe(
      'https://catalog.example.com/meta.json',
    );
  });

  it('reads the version once and caches it per remote', async () => {
    const fetchMock = vi.fn((url: string) =>
      Promise.resolve(
        url.endsWith('remotes.json')
          ? Response.json({ catalog: { manifest: 'http://x.test/mf-manifest.json' } })
          : Response.json({ version: '2.0.0' }),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    expect(await getRemoteVersion('catalog')).toBe('2.0.0');
    expect(await getRemoteVersion('catalog')).toBe('2.0.0');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('falls back to "unknown" on a network error, an unknown remote or a bad file', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('offline'))),
    );
    expect(await getRemoteVersion('catalog')).toBe(UNKNOWN_VERSION);

    resetRemoteVersionCacheForTests();
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(Response.json({}))),
    );
    expect(await getRemoteVersion('nope')).toBe(UNKNOWN_VERSION);

    resetRemoteVersionCacheForTests();
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        Promise.resolve(
          url.endsWith('remotes.json')
            ? Response.json({ cart: { manifest: 'http://x.test/mf-manifest.json' } })
            : Response.json({ version: 5 }),
        ),
      ),
    );
    expect(await getRemoteVersion('cart')).toBe(UNKNOWN_VERSION);
  });

  it('keeps "unknown" only briefly: a burst shares one lookup, a recovered remote is read again', async () => {
    let up = false;
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        up
          ? Promise.resolve(
              url.endsWith('remotes.json')
                ? Response.json({ catalog: { manifest: 'http://x.test/mf-manifest.json' } })
                : Response.json({ version: '3.1.0' }),
            )
          : Promise.reject(new Error('down')),
      ),
    );
    expect(await getRemoteVersion('catalog', 0)).toBe(UNKNOWN_VERSION);
    up = true;
    expect(await getRemoteVersion('catalog', UNKNOWN_TTL_MS - 1)).toBe(UNKNOWN_VERSION);
    expect(await getRemoteVersion('catalog', UNKNOWN_TTL_MS + 1)).toBe('3.1.0');
  });

  it('reads a known version again after the TTL, so a redeploy shows up', async () => {
    let version = '1.0.0';
    const fetchMock = vi.fn((url: string) =>
      Promise.resolve(
        url.endsWith('remotes.json')
          ? Response.json({ catalog: { manifest: 'http://x.test/mf-manifest.json' } })
          : Response.json({ version }),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    expect(await getRemoteVersion('catalog', 0)).toBe('1.0.0');
    version = '1.1.0';
    expect(await getRemoteVersion('catalog', VERSION_TTL_MS - 1)).toBe('1.0.0');
    expect(await getRemoteVersion('catalog', VERSION_TTL_MS + 1)).toBe('1.1.0');
  });
});
