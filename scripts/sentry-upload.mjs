#!/usr/bin/env node
// Injects Sentry debug IDs into each app's production build and uploads its source maps.
// Every app is handled on its own, so symbolication does not depend on one shared release
// (design.md 6.5). Credentials come from the environment only and are never printed.
//
// Build first with PUBLIC_SOURCE_MAPS=true (a normal build emits no source maps).
// Usage: node scripts/sentry-upload.mjs [--dry-run] [--keep-maps] [--require] [app ...]
//   SENTRY_AUTH_TOKEN, SENTRY_ORG, SENTRY_PROJECT   required for the upload
//   SENTRY_URL                                       optional, for self-hosted or other regions
// Without the three variables the script prints why and exits with code 0 (nothing to do),
// unless --require is passed, which turns that into an error for CI jobs that must upload.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const APPS = ['shell', 'header', 'catalog', 'cart'];
export const REQUIRED_ENV = ['SENTRY_AUTH_TOKEN', 'SENTRY_ORG', 'SENTRY_PROJECT'];

/** Names of the required variables that are unset or empty. */
export function missingEnv(env) {
  return REQUIRED_ENV.filter((name) => !env[name]);
}

/** Parses the command line into flags and the list of apps (all apps when none are named). */
export function parseArgs(argv) {
  const flags = new Set(argv.filter((arg) => arg.startsWith('--')));
  const named = argv.filter((arg) => !arg.startsWith('--'));
  const unknown = named.filter((name) => !APPS.includes(name));
  if (unknown.length > 0) throw new Error(`Unknown app: ${unknown.join(', ')}`);
  return {
    dryRun: flags.has('--dry-run'),
    keepMaps: flags.has('--keep-maps'),
    require: flags.has('--require'),
    apps: named.length > 0 ? named : APPS,
  };
}

/** The sentry-cli calls for one built app, as argument lists. */
export function buildCommands(distDir, { release } = {}) {
  const upload = ['sourcemaps', 'upload', ...(release ? ['--release', release] : []), distDir];
  return [['sourcemaps', 'inject', distDir], upload];
}

function findMaps(dir) {
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.map'))
    .map((entry) => path.join(entry.parentPath, entry.name));
}

function removeMaps(dist, log, app) {
  const maps = findMaps(dist);
  for (const file of maps) rmSync(file);
  if (maps.length > 0)
    log(`[sentry-upload] ${app}: removed ${maps.length} source map file(s) from dist`);
}

/**
 * Returns the exit code. Source maps never stay in `dist/` (it is what gets published) unless
 * `--keep-maps` or `--dry-run` is given: they are removed after the upload, when the upload fails,
 * and when it is skipped for missing credentials.
 */
export function run(argv, env, { root, exec = execFileSync, log = console.log } = {}) {
  const options = parseArgs(argv);
  const missing = missingEnv(env);
  const distOf = (app) => path.join(root, 'apps', app, 'dist');
  const cleanable = !options.dryRun && !options.keepMaps;

  if (missing.length > 0 && !options.dryRun) {
    log(`[sentry-upload] skipped, missing ${missing.join(', ')}`);
    if (cleanable) {
      for (const app of options.apps)
        if (existsSync(distOf(app))) removeMaps(distOf(app), log, app);
    }
    return options.require ? 1 : 0;
  }
  const cli = path.join(root, 'node_modules', '.bin', 'sentry-cli');
  let code = 0;

  try {
    for (const app of options.apps) {
      const dist = distOf(app);
      if (!existsSync(dist)) {
        log(`[sentry-upload] ${app}: no dist directory, run \`pnpm build\` first`);
        code = 1;
        continue;
      }
      if (findMaps(dist).length === 0) {
        log(`[sentry-upload] ${app}: no source maps in dist, build with PUBLIC_SOURCE_MAPS=true`);
        code = 1;
        continue;
      }
      // Only the shell has a release name. Remotes match by debug ID alone.
      const release =
        app === 'shell' && env.PUBLIC_APP_VERSION ? `shell@${env.PUBLIC_APP_VERSION}` : undefined;
      for (const args of buildCommands(dist, { release })) {
        log(
          `[sentry-upload] ${app}: sentry-cli ${args.slice(0, 2).join(' ')}${options.dryRun ? ' (dry run)' : ''}`,
        );
        if (options.dryRun) continue;
        exec(cli, args, { stdio: 'inherit', env });
      }
      if (cleanable) removeMaps(dist, log, app);
    }
  } finally {
    // A failed upload or a missing app must not leave maps in the apps that were not reached.
    if (cleanable) {
      for (const app of options.apps)
        if (existsSync(distOf(app))) removeMaps(distOf(app), log, app);
    }
  }
  return code;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  try {
    process.exitCode = run(process.argv.slice(2), process.env, { root });
  } catch (error) {
    // Do not print the environment: the message of a failed child process names only the command.
    console.error(`[sentry-upload] failed: ${error instanceof Error ? error.message : error}`);
    process.exitCode = 1;
  }
}
