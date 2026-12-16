#!/usr/bin/env node
// Writes the production `dist/remotes.json` of the shell (Step 21, design.md 3.4 and D7).
// Run from the shell directory right after `rsbuild build`: `node ../../scripts/write-remotes.mjs`.
//
// The registry is data, not code: the URLs come from environment variables of the hosting
// project, so they are never committed and never bundled into the shell's JavaScript. Changing
// or rolling back a remote is a variable edit plus a redeploy of static files, not a code change.
//
//   REMOTE_HEADER_URL, REMOTE_CATALOG_URL, REMOTE_CART_URL: the base URL of each deployed remote,
//   for example https://mp-catalog.pages.dev (a trailing slash is fine, a sub-path is kept).
//
// None set: `dist/remotes.json` stays as copied from `public/` (the local development registry).
// Some set: the build fails, so a half-configured deployment never ships.
// `http:` is accepted only for localhost, so the production build can be checked on this machine.
import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const REMOTE_ENV_VARS = {
  header: 'REMOTE_HEADER_URL',
  catalog: 'REMOTE_CATALOG_URL',
  cart: 'REMOTE_CART_URL',
};

/** An env var that is unset or empty counts as missing. */
function nonEmpty(value) {
  return value === undefined || value.trim() === '' ? undefined : value.trim();
}

/** The base URL of `value` without a trailing slash, or throws a message that names the variable. */
function toBase(name, value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${name} is not an absolute URL: "${value}"`);
  }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) {
    throw new Error(`${name} must use https (http is allowed only for localhost): "${value}"`);
  }
  return `${url.origin}${url.pathname.replace(/\/+$/, '')}`;
}

/**
 * Builds the registry from env vars. Returns `undefined` when none of them is set.
 * Throws when only some are set or a value is invalid.
 */
export function buildRemotes(env = process.env) {
  const entries = Object.entries(REMOTE_ENV_VARS).map(([remote, name]) => [
    remote,
    name,
    nonEmpty(env[name]),
  ]);
  const missing = entries.filter(([, , value]) => value === undefined).map(([, name]) => name);
  if (missing.length === entries.length) return undefined;
  if (missing.length > 0) {
    throw new Error(`incomplete remote registry, missing ${missing.join(', ')}`);
  }
  return Object.fromEntries(
    entries.map(([remote, name, value]) => [
      remote,
      { manifest: `${toBase(name, value)}/mf-manifest.json` },
    ]),
  );
}

/** Writes `<appDir>/dist/remotes.json`. Returns its path, or `undefined` when nothing is set. */
export function writeRemotes({ appDir, env = process.env }) {
  const remotes = buildRemotes(env);
  if (!remotes) return undefined;
  const dist = path.join(appDir, 'dist');
  if (!existsSync(dist)) {
    throw new Error(`no dist directory in ${appDir}, run the build first`);
  }
  const file = path.join(dist, 'remotes.json');
  writeFileSync(file, `${JSON.stringify(remotes, null, 2)}\n`);
  return file;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  try {
    const file = writeRemotes({ appDir: process.cwd() });
    console.log(
      file
        ? `[write-remotes] wrote ${path.relative(root, file)}`
        : '[write-remotes] no REMOTE_*_URL set, keeping the development remotes.json',
    );
  } catch (error) {
    console.error(`[write-remotes] failed: ${error instanceof Error ? error.message : error}`);
    process.exitCode = 1;
  }
}
