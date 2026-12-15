#!/usr/bin/env node
// Tiny static server for one e2e build: `node scripts/serve.mjs <name> <port> [--spa] [--switch]`.
//
// It stands in for the static host (Cloudflare Pages, Step 21) and sets the headers production
// needs: CORS on everything (a remote is loaded from the shell's origin), `no-cache` on the
// files that must never be stale (`remotes.json`, `mf-manifest.json`, `meta.json`, HTML) and
// long immutable caching on hashed assets. `--spa` answers unknown paths with `index.html`, which
// is what the shell's `_redirects` rule does in production. `--switch` adds `/__e2e/down` and
// `/__e2e/up`: while down, every other request answers 503, like a remote that is out. A test flips
// the switch of its own server, so no other test is affected.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';

const [name, portArg, ...flags] = process.argv.slice(2);
const port = Number(portArg);
if (!name || !Number.isInteger(port)) {
  console.error('usage: serve.mjs <name> <port> [--spa]');
  process.exit(1);
}
const spa = flags.includes('--spa');
const withSwitch = flags.includes('--switch');
let down = false;
const dir = path.resolve(import.meta.dirname, '../.build', name);
if (!existsSync(path.join(dir, 'index.html'))) {
  console.error(`No build in ${dir}. Run "pnpm e2e:build" first.`);
  process.exit(1);
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};
const NO_CACHE = new Set(['remotes.json', 'mf-manifest.json', 'mf-stats.json', 'meta.json']);

/** The file for a URL path, or undefined when it does not exist inside `dir`. */
function resolveFile(pathname) {
  const relative = decodeURIComponent(pathname).replace(/^\/+/, '') || 'index.html';
  const file = path.resolve(dir, relative);
  if (file !== dir && !file.startsWith(dir + path.sep)) return undefined;
  return existsSync(file) && statSync(file).isFile() ? file : undefined;
}

createServer((request, response) => {
  const { pathname } = new URL(request.url ?? '/', 'http://localhost');
  response.setHeader('Access-Control-Allow-Origin', '*');
  if (withSwitch && pathname.startsWith('/__e2e/')) {
    down = pathname === '/__e2e/down';
    response.writeHead(204);
    response.end();
    return;
  }
  if (down) {
    response.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Service unavailable');
    return;
  }
  let file = resolveFile(pathname);
  // History fallback only for paths without a file extension, so a missing script is a 404.
  if (!file && spa && path.extname(pathname) === '') file = resolveFile('/index.html');
  if (!file) {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Not found');
    return;
  }
  const base = path.basename(file);
  const cacheControl =
    NO_CACHE.has(base) || base.endsWith('.html')
      ? 'no-cache'
      : file.includes(`${path.sep}static${path.sep}`)
        ? 'public, max-age=31536000, immutable'
        : 'no-cache';
  response.writeHead(200, {
    'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream',
    'Cache-Control': cacheControl,
  });
  response.end(readFileSync(file));
}).listen(port, () => {
  console.log(`[e2e] ${name} on http://localhost:${port}`);
});
