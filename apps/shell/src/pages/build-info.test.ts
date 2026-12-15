import { afterEach, describe, expect, it, vi } from 'vitest';

import { type BuildMeta, loadBuildInfo, parseBuildMeta } from './build-info';

const REGISTRY = {
  header: { manifest: 'http://localhost:3001/mf-manifest.json' },
  catalog: { manifest: 'http://localhost:3002/mf-manifest.json' },
  cart: { manifest: 'http://localhost:3003/mf-manifest.json' },
};

function meta(name: string, version: string, builtAt = '2026-12-15T10:00:00.000Z'): BuildMeta {
  return {
    name,
    version,
    gitSha: 'abc1234',
    builtAt,
    uiVersion: '0.1.0',
    contractsVersion: '0.2.0',
  };
}

/** Fake network: URL to JSON body, `null` for a network error, a number for an HTTP status. */
function stubNetwork(routes: Record<string, unknown>) {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string) => {
      const url = input;
      const route =
        url in routes ? routes[url] : routes[new URL(url, 'http://localhost:3000').pathname];
      if (route === null || route === undefined) return Promise.reject(new TypeError('offline'));
      if (typeof route === 'number') return Promise.resolve(new Response('', { status: route }));
      return Promise.resolve(Response.json(route));
    }),
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('parseBuildMeta', () => {
  it('accepts a complete meta.json and rejects anything else', () => {
    expect(parseBuildMeta(meta('catalog', '1.0.0'))).toEqual(meta('catalog', '1.0.0'));
    expect(parseBuildMeta({ ...meta('catalog', '1.0.0'), version: '' })).toBeUndefined();
    expect(parseBuildMeta({ name: 'catalog' })).toBeUndefined();
    expect(parseBuildMeta(null)).toBeUndefined();
    expect(parseBuildMeta('text')).toBeUndefined();
  });
});

describe('loadBuildInfo', () => {
  it('lists the shell first and every remote, read from meta.json next to each manifest', async () => {
    stubNetwork({
      '/remotes.json': REGISTRY,
      '/meta.json': meta('shell', '1.0.0'),
      'http://localhost:3001/meta.json': meta('header', '1.1.0'),
      'http://localhost:3002/meta.json': meta('catalog', '1.2.0'),
      'http://localhost:3003/meta.json': meta('cart', '1.3.0'),
    });
    const rows = await loadBuildInfo();
    expect(rows.map((row) => row.id)).toEqual(['shell', 'header', 'catalog', 'cart']);
    expect(rows.map((row) => (row.status === 'ok' ? row.meta.version : row.status))).toEqual([
      '1.0.0',
      '1.1.0',
      '1.2.0',
      '1.3.0',
    ]);
  });

  it('marks only the failing row as unavailable (network error, HTTP error, broken file)', async () => {
    stubNetwork({
      '/remotes.json': REGISTRY,
      '/meta.json': meta('shell', '1.0.0'),
      'http://localhost:3001/meta.json': null,
      'http://localhost:3002/meta.json': 404,
      'http://localhost:3003/meta.json': { version: 5 },
    });
    const rows = await loadBuildInfo();
    expect(rows.map((row) => row.status)).toEqual([
      'ok',
      'unavailable',
      'unavailable',
      'unavailable',
    ]);
  });

  it('keeps the shell row when remotes.json cannot be read', async () => {
    stubNetwork({ '/remotes.json': 500, '/meta.json': meta('shell', '1.0.0') });
    const rows = await loadBuildInfo();
    expect(rows.map((row) => row.status)).toEqual([
      'ok',
      'unavailable',
      'unavailable',
      'unavailable',
    ]);
  });

  it('shows only the redeployed remote with a new version and build time (Independent deploy is visible)', async () => {
    const shared = {
      '/remotes.json': REGISTRY,
      '/meta.json': meta('shell', '1.0.0'),
      'http://localhost:3001/meta.json': meta('header', '1.1.0'),
      'http://localhost:3003/meta.json': meta('cart', '1.3.0'),
    };
    stubNetwork({ ...shared, 'http://localhost:3002/meta.json': meta('catalog', '1.2.0') });
    const before = await loadBuildInfo();

    stubNetwork({
      ...shared,
      'http://localhost:3002/meta.json': meta('catalog', '1.3.0', '2026-12-16T09:30:00.000Z'),
    });
    const after = await loadBuildInfo();

    const changed = after.filter(
      (row, index) => JSON.stringify(row) !== JSON.stringify(before[index]),
    );
    expect(changed.map((row) => row.id)).toEqual(['catalog']);
    expect(changed[0]).toMatchObject({
      status: 'ok',
      meta: { version: '1.3.0', builtAt: '2026-12-16T09:30:00.000Z' },
    });
  });
});
