import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, describe, expect, it, vi } from 'vitest';

// @ts-expect-error the script is plain JavaScript without type declarations
import * as script from '../../../scripts/sentry-upload.mjs';

interface Script {
  APPS: string[];
  missingEnv: (env: Record<string, string>) => string[];
  parseArgs: (argv: string[]) => {
    dryRun: boolean;
    keepMaps: boolean;
    require: boolean;
    apps: string[];
  };
  buildCommands: (dist: string, options?: { release?: string }) => string[][];
  run: (
    argv: string[],
    env: Record<string, string>,
    options: { root: string; exec: (...args: unknown[]) => void; log: (message: string) => void },
  ) => number;
}
const { APPS, missingEnv, parseArgs, buildCommands, run } = script as Script;

const dirs: string[] = [];
afterAll(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

function makeRoot(apps: string[]): string {
  const root = mkdtempSync(path.join(tmpdir(), 'mp-sentry-'));
  dirs.push(root);
  for (const app of apps) {
    const dist = path.join(root, 'apps', app, 'dist', 'static');
    mkdirSync(dist, { recursive: true });
    writeFileSync(path.join(dist, 'main.js'), '');
    writeFileSync(path.join(dist, 'main.js.map'), '{}');
  }
  return root;
}

const credentials = { SENTRY_AUTH_TOKEN: 'secret-token', SENTRY_ORG: 'o', SENTRY_PROJECT: 'p' };

describe('sentry-upload', () => {
  it('names the missing variables and parses arguments', () => {
    expect(missingEnv({ SENTRY_ORG: 'o' })).toEqual(['SENTRY_AUTH_TOKEN', 'SENTRY_PROJECT']);
    expect(parseArgs([]).apps).toEqual(APPS);
    expect(parseArgs(['catalog', '--dry-run'])).toMatchObject({ apps: ['catalog'], dryRun: true });
    expect(() => parseArgs(['nope'])).toThrow('Unknown app: nope');
  });

  it('injects first, then uploads, with a release only when given', () => {
    expect(buildCommands('/d')).toEqual([
      ['sourcemaps', 'inject', '/d'],
      ['sourcemaps', 'upload', '/d'],
    ]);
    expect(buildCommands('/d', { release: 'shell@1.0.0' })[1]).toEqual([
      'sourcemaps',
      'upload',
      '--release',
      'shell@1.0.0',
      '/d',
    ]);
  });

  it('skips with a message and no error when credentials are missing, fails with --require', () => {
    const exec = vi.fn();
    const log = vi.fn();
    expect(run([], {}, { root: '/x', exec, log })).toBe(0);
    expect(run(['--require'], {}, { root: '/x', exec, log })).toBe(1);
    expect(exec).not.toHaveBeenCalled();
    expect(log.mock.calls[0]?.[0]).toContain('SENTRY_AUTH_TOKEN');
  });

  it('runs inject and upload per app, removes maps afterwards and never logs the token', () => {
    const root = makeRoot(['catalog', 'shell']);
    const exec = vi.fn();
    const log = vi.fn();

    const code = run(
      ['catalog', 'shell'],
      { ...credentials, PUBLIC_APP_VERSION: '1.0.0' },
      { root, exec, log },
    );

    expect(code).toBe(0);
    expect(exec).toHaveBeenCalledTimes(4);
    expect(exec.mock.calls[3]?.[1]).toContain('shell@1.0.0');
    expect(exec.mock.calls[1]?.[1]).not.toContain('--release');
    expect(existsSync(path.join(root, 'apps/catalog/dist/static/main.js.map'))).toBe(false);
    expect(existsSync(path.join(root, 'apps/catalog/dist/static/main.js'))).toBe(true);
    expect(JSON.stringify(log.mock.calls)).not.toContain('secret-token');
  });

  it('--dry-run changes nothing and --keep-maps keeps the maps', () => {
    const root = makeRoot(['header']);
    const exec = vi.fn();
    expect(run(['header', '--dry-run'], {}, { root, exec, log: vi.fn() })).toBe(0);
    expect(exec).not.toHaveBeenCalled();
    run(['header', '--keep-maps'], credentials, { root, exec, log: vi.fn() });
    expect(existsSync(path.join(root, 'apps/header/dist/static/main.js.map'))).toBe(true);
  });

  it('removes the maps when the upload fails, and still reports the failure', () => {
    const root = makeRoot(['cart']);
    const exec = vi.fn(() => {
      throw new Error('upload failed');
    });
    expect(() => run(['cart'], credentials, { root, exec, log: vi.fn() })).toThrow('upload failed');
    expect(existsSync(path.join(root, 'apps/cart/dist/static/main.js.map'))).toBe(false);
  });

  it('removes the maps when the upload is skipped for missing credentials', () => {
    const root = makeRoot(['cart']);
    expect(run(['cart'], {}, { root, exec: vi.fn(), log: vi.fn() })).toBe(0);
    expect(existsSync(path.join(root, 'apps/cart/dist/static/main.js.map'))).toBe(false);
    expect(existsSync(path.join(root, 'apps/cart/dist/static/main.js'))).toBe(true);
  });

  it('fails clearly when the build has no source maps', () => {
    const root = makeRoot(['cart']);
    rmSync(path.join(root, 'apps/cart/dist/static/main.js.map'));
    const log = vi.fn();
    expect(run(['cart'], credentials, { root, exec: vi.fn(), log })).toBe(1);
    expect(log.mock.calls[0]?.[0]).toContain('PUBLIC_SOURCE_MAPS=true');
  });

  it('cleans every app even when one app is missing or an upload fails', () => {
    const root = makeRoot(['shell', 'catalog', 'cart']);
    const log = vi.fn();
    // `header` was not built: the run reports failure but keeps going and cleans the rest.
    expect(run([], credentials, { root, exec: vi.fn(), log })).toBe(1);
    for (const app of ['shell', 'catalog', 'cart']) {
      expect(existsSync(path.join(root, `apps/${app}/dist/static/main.js.map`))).toBe(false);
    }

    const root2 = makeRoot(['shell', 'header', 'catalog', 'cart']);
    const exec = vi.fn(() => {
      throw new Error('upload failed');
    });
    expect(() => run([], credentials, { root: root2, exec, log: vi.fn() })).toThrow(
      'upload failed',
    );
    for (const app of ['shell', 'header', 'catalog', 'cart']) {
      expect(existsSync(path.join(root2, `apps/${app}/dist/static/main.js.map`))).toBe(false);
    }
  });

  it('fails clearly when an app was not built', () => {
    const log = vi.fn();
    expect(run(['cart'], credentials, { root: makeRoot([]), exec: vi.fn(), log })).toBe(1);
    expect(log.mock.calls[0]?.[0]).toContain('pnpm build');
  });
});
