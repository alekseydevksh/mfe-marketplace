import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, describe, expect, it, vi } from 'vitest';

import { createShared, debugCrashExposes, defineMfeConfig, resolveBuildInfo } from './rsbuild';

const tempDirs: string[] = [];

afterAll(() => {
  for (const dir of tempDirs) rmSync(dir, { recursive: true, force: true });
});

function makeApp(pkg: object): string {
  const root = mkdtempSync(path.join(tmpdir(), 'mp-config-'));
  tempDirs.push(root);
  writeFileSync(path.join(root, 'package.json'), JSON.stringify(pkg));
  return root;
}

describe('createShared', () => {
  it('shares only the singletons the app declares, with requiredVersion from package.json', () => {
    const shared = createShared({
      dependencies: { react: '19.3.1', 'react-dom': '19.3.1', zod: '4.6.7' },
    });
    expect(Object.keys(shared)).toEqual(['react', 'react-dom']);
    expect(shared.react).toEqual({ singleton: true, requiredVersion: '19.3.1', eager: false });
  });
});

describe('createShared declared in other sections', () => {
  it('reads devDependencies and turns the check off for non-semver specifiers', () => {
    const shared = createShared({
      devDependencies: { msw: '3.0.10' },
      dependencies: { react: 'catalog:', 'react-dom': 'workspace:*' },
    });
    expect(shared.msw?.requiredVersion).toBe('3.0.10');
    expect(shared.react?.requiredVersion).toBe(false);
    expect(shared['react-dom']?.requiredVersion).toBe(false);
  });
});

describe('resolveBuildInfo', () => {
  it('uses the package version and the GITHUB_SHA prefix', () => {
    const info = resolveBuildInfo({ version: '1.2.3' }, { GITHUB_SHA: 'abcdef0123456' }, () => 'x');
    expect(info).toEqual({ version: '1.2.3', gitSha: 'abcdef0' });
  });

  it('lets PUBLIC_* env vars override and falls back to git', () => {
    expect(
      resolveBuildInfo(
        { version: '1.2.3' },
        { PUBLIC_APP_VERSION: '9.9.9', PUBLIC_GIT_SHA: 'cafe' },
      ),
    ).toEqual({ version: '9.9.9', gitSha: 'cafe' });
    expect(resolveBuildInfo({}, {}, () => 'fromgit')).toEqual({
      version: '0.0.0',
      gitSha: 'fromgit',
    });
  });
});

describe('defineMfeConfig', () => {
  const root = makeApp({ name: '@mp/probe', version: '2.0.0', dependencies: { react: '19.3.1' } });
  const env = { PUBLIC_GIT_SHA: 'abc1234' };

  it('sets the port, an origin allowlist (never `true`) and the extra origins', () => {
    const config = defineMfeConfig({
      name: 'probe',
      port: 3009,
      root,
      env,
      allowedOrigins: ['https://shell.example.com'],
    });
    expect(config.server?.port).toBe(3009);
    const cors = config.server?.cors;
    expect(cors).not.toBe(true);
    expect(typeof cors).toBe('object');
    const origins = (cors as { origin: unknown[] }).origin;
    expect(origins).toContain('https://shell.example.com');
    expect(origins).toHaveLength(2);
  });

  it('defines PUBLIC_APP_VERSION and PUBLIC_GIT_SHA as string literals', () => {
    const config = defineMfeConfig({ name: 'probe', port: 3009, root, env });
    expect(config.source?.define).toEqual({
      'import.meta.env.PUBLIC_APP_VERSION': '"2.0.0"',
      'import.meta.env.PUBLIC_GIT_SHA': '"abc1234"',
    });
  });

  it('includes the workspace packages directory for transpiling', () => {
    const config = defineMfeConfig({
      name: 'probe',
      port: 3009,
      root,
      env,
      workspaceDirs: ['/repo/packages'],
    });
    const [rule] = config.source?.include as RegExp[];
    expect(rule?.test('/repo/packages/ui/src/index.ts')).toBe(true);
    expect(rule?.test('/repo/apps/shell/src/index.ts')).toBe(false);
    expect(rule?.test('/repo/packages-legacy/ui/src/index.ts')).toBe(false);
    expect(rule?.test('/repo/packages/ui/node_modules/zod/index.js')).toBe(false);
  });

  it('sets an absolute asset prefix only when PUBLIC_ASSET_PREFIX is set', () => {
    expect(defineMfeConfig({ name: 'probe', port: 1, root, env }).output).toEqual({});
    const prefixed = defineMfeConfig({
      name: 'probe',
      port: 1,
      root,
      env: { ...env, PUBLIC_ASSET_PREFIX: 'https://catalog.example.com/' },
    });
    expect(prefixed.output?.assetPrefix).toBe('https://catalog.example.com/');
  });

  it('emits hidden source maps only in production builds that ask for them', () => {
    const prod = { ...env, NODE_ENV: 'production' };
    const none = defineMfeConfig({ name: 'probe', port: 1, root, env: prod });
    expect(none.output?.sourceMap).toBeUndefined();
    const dev = defineMfeConfig({
      name: 'probe',
      port: 1,
      root,
      env: { ...env, PUBLIC_SOURCE_MAPS: 'true' },
    });
    expect(dev.output?.sourceMap).toBeUndefined();
    const maps = defineMfeConfig({
      name: 'probe',
      port: 1,
      root,
      env: { ...prod, PUBLIC_SOURCE_MAPS: 'true' },
    });
    expect(maps.output?.sourceMap).toEqual({ js: 'hidden-source-map' });
  });

  it('exposes DebugCrash only in debug builds', () => {
    expect(debugCrashExposes({})).toEqual({});
    expect(debugCrashExposes({ PUBLIC_ENABLE_DEBUG: 'false' })).toEqual({});
    expect(Object.keys(debugCrashExposes({ PUBLIC_ENABLE_DEBUG: 'true' }))).toEqual([
      './DebugCrash',
    ]);
  });

  it('warns when a remote is built for production without PUBLIC_ASSET_PREFIX', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const production = { ...env, NODE_ENV: 'production' };
    defineMfeConfig({ name: 'probe', port: 1, root, env: production });
    expect(warn).not.toHaveBeenCalled();
    defineMfeConfig({
      name: 'probe',
      port: 1,
      root,
      env: production,
      exposes: { './A': './a.ts' },
    });
    expect(warn).toHaveBeenCalledOnce();
    defineMfeConfig({
      name: 'probe',
      port: 1,
      root,
      env: { ...production, PUBLIC_ASSET_PREFIX: 'https://x.example.com/' },
      exposes: { './A': './a.ts' },
    });
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });
});
