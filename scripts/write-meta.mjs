#!/usr/bin/env node
// Writes `dist/meta.json` next to the build output of one app (Step 18, shell spec "Build info page").
// Run from the app directory right after `rsbuild build`: `node ../../scripts/write-meta.mjs`.
//
// meta.json holds: name, version, gitSha, builtAt, uiVersion, contractsVersion.
// Version and git SHA follow the same rules as `resolveBuildInfo` in `@mp/config`
// (PUBLIC_APP_VERSION and PUBLIC_GIT_SHA win, then package.json and git), so the file, the
// bundle and the Sentry release agree. `@mp/ui` and `@mp/contracts` versions are read from the
// workspace, which is what each app bundles (design.md D16).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** An env var that is unset or empty counts as missing. */
function nonEmpty(value) {
  return value === undefined || value === '' ? undefined : value;
}

function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

function readGitShaFromGit() {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return 'unknown';
  }
}

/** Builds the content of meta.json for the app in `appDir`. `root` is the repository root. */
export function buildMeta({
  root,
  appDir,
  env = process.env,
  now = new Date(),
  readGitSha = readGitShaFromGit,
}) {
  const pkg = readJson(path.join(appDir, 'package.json'));
  const ui = readJson(path.join(root, 'packages', 'ui', 'package.json'));
  const contracts = readJson(path.join(root, 'packages', 'contracts', 'package.json'));
  return {
    name: String(pkg.name ?? path.basename(appDir)).replace(/^@mp\//, ''),
    version: nonEmpty(env.PUBLIC_APP_VERSION) ?? pkg.version ?? '0.0.0',
    gitSha: (nonEmpty(env.PUBLIC_GIT_SHA) ?? nonEmpty(env.GITHUB_SHA) ?? readGitSha()).slice(0, 7),
    builtAt: now.toISOString(),
    uiVersion: ui.version,
    contractsVersion: contracts.version,
  };
}

/** Writes `<appDir>/dist/meta.json` and returns its path. Fails when there is no `dist/`. */
export function writeMeta(options) {
  const dist = path.join(options.appDir, 'dist');
  if (!existsSync(dist)) {
    throw new Error(`no dist directory in ${options.appDir}, run the build first`);
  }
  mkdirSync(dist, { recursive: true });
  const file = path.join(dist, 'meta.json');
  writeFileSync(file, `${JSON.stringify(buildMeta(options), null, 2)}\n`);
  return file;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  try {
    const file = writeMeta({ root, appDir: process.cwd() });
    console.log(`[write-meta] wrote ${path.relative(root, file)}`);
  } catch (error) {
    console.error(`[write-meta] failed: ${error instanceof Error ? error.message : error}`);
    process.exitCode = 1;
  }
}
