// Shared Rsbuild config for the shell and every remote (design.md 6.1, 6.6, section 7).
// Keep this file free of relative imports: Rsbuild loads rsbuild.config.ts through Node,
// and this file is loaded from the workspace.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { pluginModuleFederation } from '@module-federation/rsbuild-plugin';
import { defaultAllowedOrigins, type RsbuildConfig } from '@rsbuild/core';
import { pluginReact } from '@rsbuild/plugin-react';

/** Libraries that are shared singletons at runtime (design.md 6.1). */
export const SHARED_SINGLETONS = [
  'react',
  'react-dom',
  'react-router',
  'msw',
  // EXPERIMENT (Step 19, variant 1): shared state libraries.
  '@tanstack/react-query',
  'zustand',
] as const;

interface PackageJson {
  name?: string;
  version?: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
}

interface SharedEntry {
  singleton: true;
  /** `false` turns the version check off, used when the specifier is not a semver range. */
  requiredVersion: string | false;
  eager: false;
}

export interface BuildInfo {
  version: string;
  gitSha: string;
}

export interface MfeConfigOptions {
  /** Module Federation name. Must be unique and a valid identifier, for example `catalog`. */
  name: string;
  /** Dev and preview server port (3000 shell, 3001 header, 3002 catalog, 3003 cart). */
  port: number;
  /** App root, where `package.json` lives. Defaults to the current working directory. */
  root?: string;
  /** Modules this app exposes, for example `{ './Header': './src/exposes/header.tsx' }`. */
  exposes?: Record<string, string>;
  /** Extra origins allowed to load this app in dev and preview, besides localhost. */
  allowedOrigins?: string[];
  /** Directories of workspace packages that need transpiling. Defaults to `packages/*` of the repo. */
  workspaceDirs?: string[];
  /** Environment to read from. Defaults to `process.env`. */
  env?: NodeJS.ProcessEnv;
}

/**
 * The `./DebugCrash` expose, only when the build has `PUBLIC_ENABLE_DEBUG=true`. A normal build
 * does not ship a module whose only purpose is to throw (Step 17).
 */
export function debugCrashExposes(env: NodeJS.ProcessEnv = process.env): Record<string, string> {
  return env.PUBLIC_ENABLE_DEBUG === 'true'
    ? { './DebugCrash': './src/exposes/debug-crash.tsx' }
    : {};
}

/** An env var that is unset or empty counts as missing. */
function nonEmpty(value: string | undefined): string | undefined {
  return value === undefined || value === '' ? undefined : value;
}

function readPackageJson(root: string): PackageJson {
  return JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')) as PackageJson;
}

// `workspace:*`, `catalog:` and similar specifiers are not semver ranges for the MF runtime.
const SEMVER_RANGE = /^[\d^~<>=v*xX]/;

/**
 * `requiredVersion` for each singleton that the app lists in its package.json, in any of
 * dependencies, devDependencies or peerDependencies (an app may list `msw` as a dev dependency).
 */
export function createShared(pkg: PackageJson): Record<string, SharedEntry> {
  const declared = { ...pkg.devDependencies, ...pkg.peerDependencies, ...pkg.dependencies };
  const shared: Record<string, SharedEntry> = {};
  for (const name of SHARED_SINGLETONS) {
    const requiredVersion = declared[name];
    if (requiredVersion !== undefined) {
      shared[name] = {
        singleton: true,
        requiredVersion: SEMVER_RANGE.test(requiredVersion) ? requiredVersion : false,
        eager: false,
      };
    }
  }
  return shared;
}

/** App version from package.json and the short git SHA. Env vars win, so CI can set both. */
export function resolveBuildInfo(
  pkg: PackageJson,
  env: NodeJS.ProcessEnv = process.env,
  readGitSha: () => string = readGitShaFromGit,
): BuildInfo {
  const version = nonEmpty(env.PUBLIC_APP_VERSION) ?? pkg.version ?? '0.0.0';
  // On pull_request events GITHUB_SHA is the synthetic merge commit. CI should export
  // PUBLIC_GIT_SHA with the head commit so the build info matches a real commit.
  const gitSha =
    nonEmpty(env.PUBLIC_GIT_SHA) ?? nonEmpty(env.GITHUB_SHA)?.slice(0, 7) ?? readGitSha();
  return { version, gitSha };
}

function readGitShaFromGit(): string {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return 'unknown';
  }
}

/**
 * Rsbuild config shared by all apps. Callers merge their own overrides with `mergeRsbuildConfig`.
 *
 * - CORS is an origin allowlist, never `true` (design.md section 7, item 13).
 * - A production remote needs an absolute asset prefix from `PUBLIC_ASSET_PREFIX` (item 11).
 * - Hidden source maps for Sentry only with `PUBLIC_SOURCE_MAPS=true` in a production build (Step 17).
 * - Module Federation type generation is off (dynamic remotes, decision log 2026-12-13).
 */
export function defineMfeConfig(options: MfeConfigOptions): RsbuildConfig {
  const root = options.root ?? process.cwd();
  const env = options.env ?? process.env;
  const pkg = readPackageJson(root);
  const { version, gitSha } = resolveBuildInfo(pkg, env);
  const workspaceDirs = options.workspaceDirs ?? [path.resolve(root, '../../packages')];
  const assetPrefix = nonEmpty(env.PUBLIC_ASSET_PREFIX);
  if (
    !assetPrefix &&
    env.NODE_ENV === 'production' &&
    Object.keys(options.exposes ?? {}).length > 0
  ) {
    // A remote built without an absolute prefix fails at runtime (gotcha 11, #RUNTIME-001).
    console.warn(
      `[@mp/config] "${options.name}" exposes modules but PUBLIC_ASSET_PREFIX is not set. ` +
        'Its manifest will have a relative publicPath and a host on another origin cannot load it.',
    );
  }

  return {
    plugins: [
      pluginReact(),
      pluginModuleFederation({
        name: options.name,
        exposes: options.exposes ?? {},
        shared: createShared(pkg),
        dts: false,
      }),
    ],
    source: {
      // Workspace packages are symlinked into node_modules, so match their real paths.
      // Anchor on the directory plus a separator, and skip nested node_modules.
      include: workspaceDirs.map(
        (dir) =>
          new RegExp(`^${escapeRegExp(dir.replace(/[\\/]+$/, ''))}[\\\\/](?!.*node_modules)`),
      ),
      define: {
        'import.meta.env.PUBLIC_APP_VERSION': JSON.stringify(version),
        'import.meta.env.PUBLIC_GIT_SHA': JSON.stringify(gitSha),
      },
    },
    output: {
      ...(assetPrefix ? { assetPrefix } : {}),
      // Hidden source maps (no `sourceMappingURL` comment) only when asked for with
      // `PUBLIC_SOURCE_MAPS=true`, so a normal build never leaves maps in `dist/`. The upload
      // script (`scripts/sentry-upload.mjs`) injects debug IDs, uploads them and deletes the maps.
      ...(env.NODE_ENV === 'production' && env.PUBLIC_SOURCE_MAPS === 'true'
        ? { sourceMap: { js: 'hidden-source-map' as const } }
        : {}),
    },
    server: {
      port: options.port,
      strictPort: true,
      // `defaultAllowedOrigins` is a RegExp for localhost, 127.0.0.1 and [::1] on any port.
      cors: { origin: [defaultAllowedOrigins, ...(options.allowedOrigins ?? [])] },
    },
    dev: { assetPrefix: true },
  };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
