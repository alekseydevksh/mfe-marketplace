import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

// The Cloudflare Pages files of Step 21 (design.md 6.1, gotchas 4, 5 and 8, docs/deployment.md).
const appsDir = path.resolve(import.meta.dirname, '../../../apps');

type Rules = Map<string, Map<string, string>>;

/** Parses a `_headers` file: a path line, then indented `Name: value` lines. */
function parseHeaders(app: string): Rules {
  const rules: Rules = new Map();
  let current: Map<string, string> | undefined;
  const text = readFileSync(path.join(appsDir, app, 'public', '_headers'), 'utf8');
  for (const line of text.split('\n')) {
    if (line.trim() === '' || line.startsWith('#')) continue;
    if (/^\s/.test(line)) {
      const [name = '', ...value] = line.trim().split(':');
      current?.set(name.toLowerCase(), value.join(':').trim());
    } else {
      current = rules.get(line.trim()) ?? new Map();
      rules.set(line.trim(), current);
    }
  }
  return rules;
}

const REMOTES = ['header', 'catalog', 'cart'];
const NO_CACHE_REMOTE = [
  '/',
  '/index.html',
  '/mf-manifest.json',
  '/mf-stats.json',
  '/meta.json',
  '/mockServiceWorker.js',
];
const NO_CACHE_SHELL = ['/', '/index.html', '/remotes.json', '/meta.json', '/mockServiceWorker.js'];
const IMMUTABLE = 'public, max-age=31536000, immutable';

describe.each(REMOTES)('%s remote _headers', (app) => {
  const rules = parseHeaders(app);

  it('Cross-origin loading: every file allows any origin to read it', () => {
    expect(rules.get('/*')?.get('access-control-allow-origin')).toBe('*');
  });

  it('Stale manifest: manifest, stats, meta and html are revalidated on every load', () => {
    for (const file of NO_CACHE_REMOTE) {
      expect(rules.get(file)?.get('cache-control'), file).toBe('no-cache');
    }
  });

  it('Hashed assets: cached for a year as immutable', () => {
    expect(rules.get('/static/*')?.get('cache-control')).toBe(IMMUTABLE);
  });

  it('No conflicting directives: the catch-all rule sets no Cache-Control', () => {
    expect(rules.get('/*')?.has('cache-control')).toBe(false);
  });
});

describe('shell _headers and _redirects', () => {
  const rules = parseHeaders('shell');

  it('Stale registry: remotes.json, index.html and meta.json are never cached', () => {
    for (const file of NO_CACHE_SHELL) {
      expect(rules.get(file)?.get('cache-control'), file).toBe('no-cache');
    }
  });

  it('Hashed assets: cached for a year as immutable', () => {
    expect(rules.get('/static/*')?.get('cache-control')).toBe(IMMUTABLE);
  });

  it('No conflicting directives: there is no catch-all Cache-Control', () => {
    expect(rules.get('/*')?.has('cache-control') ?? false).toBe(false);
  });

  it('SPA fallback: Pages falls back to index.html itself, so there is no _redirects and no top-level 404.html', () => {
    expect(existsSync(path.join(appsDir, 'shell', 'public', '_redirects'))).toBe(false);
    expect(existsSync(path.join(appsDir, 'shell', 'public', '404.html'))).toBe(false);
  });
});

describe.each(['shell', ...REMOTES])('%s static 404', (app) => {
  it('Missing hashed file: /static/ has its own 404.html so it never gets index.html', () => {
    expect(existsSync(path.join(appsDir, app, 'public', 'static', '404.html'))).toBe(true);
  });
});
