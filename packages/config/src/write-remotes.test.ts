import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

// @ts-expect-error the script is plain JavaScript without type declarations
import * as script from '../../../scripts/write-remotes.mjs';

type Env = Record<string, string>;
type Registry = Record<'header' | 'catalog' | 'cart', { manifest: string }>;
const { buildRemotes, writeRemotes } = script as {
  buildRemotes: (env: Env) => Registry | undefined;
  writeRemotes: (options: { appDir: string; env: Env }) => string | undefined;
};

const full: Env = {
  REMOTE_HEADER_URL: 'https://mp-header.pages.dev',
  REMOTE_CATALOG_URL: 'https://mp-catalog.pages.dev/',
  REMOTE_CART_URL: 'https://mp-cart.pages.dev',
};

const dirs: string[] = [];
afterAll(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

function makeApp(): string {
  const appDir = mkdtempSync(path.join(tmpdir(), 'mp-remotes-'));
  dirs.push(appDir);
  mkdirSync(path.join(appDir, 'dist'));
  writeFileSync(path.join(appDir, 'dist', 'remotes.json'), '{"dev":true}');
  return appDir;
}

describe('write-remotes', () => {
  it('Production registry: builds manifest URLs from the three remote origins', () => {
    expect(buildRemotes(full)).toEqual({
      header: { manifest: 'https://mp-header.pages.dev/mf-manifest.json' },
      catalog: { manifest: 'https://mp-catalog.pages.dev/mf-manifest.json' },
      cart: { manifest: 'https://mp-cart.pages.dev/mf-manifest.json' },
    });
  });

  it('Production registry: a trailing slash is dropped and a sub-path is kept', () => {
    const remotes = buildRemotes({ ...full, REMOTE_CART_URL: 'https://mp-cart.pages.dev/v2/' });
    expect(remotes?.cart.manifest).toBe('https://mp-cart.pages.dev/v2/mf-manifest.json');
  });

  it('Development registry: with no variable set nothing is generated', () => {
    expect(buildRemotes({})).toBeUndefined();
    expect(buildRemotes({ REMOTE_CART_URL: '  ' })).toBeUndefined();
  });

  it('Half-configured deployment: fails and names the missing variables', () => {
    expect(() => buildRemotes({ REMOTE_HEADER_URL: 'https://mp-header.pages.dev' })).toThrow(
      /REMOTE_CATALOG_URL, REMOTE_CART_URL/,
    );
  });

  it('Invalid URL: rejects relative URLs and plain http outside localhost', () => {
    expect(() => buildRemotes({ ...full, REMOTE_HEADER_URL: '/header' })).toThrow(
      /REMOTE_HEADER_URL is not an absolute URL/,
    );
    expect(() =>
      buildRemotes({ ...full, REMOTE_HEADER_URL: 'http://mp-header.pages.dev' }),
    ).toThrow(/must use https/);
  });

  it('Local check: allows http for localhost and the IPv6 loopback', () => {
    const ipv6 = buildRemotes({ ...full, REMOTE_CART_URL: 'http://[::1]:4003' });
    expect(ipv6?.cart.manifest).toBe('http://[::1]:4003/mf-manifest.json');
    const remotes = buildRemotes({ ...full, REMOTE_HEADER_URL: 'http://localhost:4001' });
    expect(remotes?.header.manifest).toBe('http://localhost:4001/mf-manifest.json');
  });

  it('Writes dist/remotes.json and replaces the development file', () => {
    const appDir = makeApp();
    const file = writeRemotes({ appDir, env: full }) ?? '';
    expect(file).toBe(path.join(appDir, 'dist', 'remotes.json'));
    const written = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
    expect(Object.keys(written)).toEqual(['header', 'catalog', 'cart']);
  });

  it('Leaves dist/remotes.json untouched when no variable is set', () => {
    const appDir = makeApp();
    expect(writeRemotes({ appDir, env: {} })).toBeUndefined();
    expect(readFileSync(path.join(appDir, 'dist', 'remotes.json'), 'utf8')).toBe('{"dev":true}');
  });
});
