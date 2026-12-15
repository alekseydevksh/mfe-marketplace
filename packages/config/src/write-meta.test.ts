import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

// @ts-expect-error the script is plain JavaScript without type declarations
import * as script from '../../../scripts/write-meta.mjs';

interface Meta {
  name: string;
  version: string;
  gitSha: string;
  builtAt: string;
  uiVersion: string;
  contractsVersion: string;
}
interface Options {
  root: string;
  appDir: string;
  env?: Record<string, string>;
  now?: Date;
  readGitSha?: () => string;
}
const { buildMeta, writeMeta } = script as {
  buildMeta: (options: Options) => Meta;
  writeMeta: (options: Options) => string;
};

const dirs: string[] = [];
afterAll(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

function makeRepo(): { root: string; appDir: string } {
  const root = mkdtempSync(path.join(tmpdir(), 'mp-meta-'));
  dirs.push(root);
  const appDir = path.join(root, 'apps', 'catalog');
  mkdirSync(path.join(appDir, 'dist'), { recursive: true });
  for (const [dir, name, version] of [
    [appDir, '@mp/catalog', '1.2.0'],
    [path.join(root, 'packages', 'ui'), '@mp/ui', '0.3.0'],
    [path.join(root, 'packages', 'contracts'), '@mp/contracts', '0.4.0'],
  ] as const) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name, version }));
  }
  return { root, appDir };
}

const now = new Date('2026-12-15T10:00:00.000Z');

describe('write-meta', () => {
  it('describes the app and the versions of the shared packages it bundles', () => {
    const { root, appDir } = makeRepo();
    expect(buildMeta({ root, appDir, env: {}, now, readGitSha: () => 'abc1234' })).toEqual({
      name: 'catalog',
      version: '1.2.0',
      gitSha: 'abc1234',
      builtAt: '2026-12-15T10:00:00.000Z',
      uiVersion: '0.3.0',
      contractsVersion: '0.4.0',
    });
  });

  it('lets PUBLIC_APP_VERSION and PUBLIC_GIT_SHA win, as the bundle does', () => {
    const { root, appDir } = makeRepo();
    const env = { PUBLIC_APP_VERSION: '9.9.9', PUBLIC_GIT_SHA: 'deadbee', GITHUB_SHA: 'ignored' };
    expect(buildMeta({ root, appDir, env, now })).toMatchObject({
      version: '9.9.9',
      gitSha: 'deadbee',
    });
  });

  it('shortens a full PUBLIC_GIT_SHA to 7 characters', () => {
    const { root, appDir } = makeRepo();
    const env = { PUBLIC_GIT_SHA: '0123456789abcdef0123456789abcdef01234567' };
    expect(buildMeta({ root, appDir, env, now }).gitSha).toBe('0123456');
  });

  it('uses the short GITHUB_SHA and treats empty variables as unset', () => {
    const { root, appDir } = makeRepo();
    const env = { PUBLIC_APP_VERSION: '', PUBLIC_GIT_SHA: '', GITHUB_SHA: '0123456789abcdef' };
    expect(buildMeta({ root, appDir, env, now })).toMatchObject({
      version: '1.2.0',
      gitSha: '0123456',
    });
  });

  it('writes dist/meta.json as JSON', () => {
    const { root, appDir } = makeRepo();
    const file = writeMeta({ root, appDir, env: {}, now, readGitSha: () => 'abc1234' });
    expect(file).toBe(path.join(appDir, 'dist', 'meta.json'));
    expect((JSON.parse(readFileSync(file, 'utf8')) as Meta).version).toBe('1.2.0');
  });

  it('fails when the app has not been built', () => {
    const { root, appDir } = makeRepo();
    rmSync(path.join(appDir, 'dist'), { recursive: true });
    expect(() => writeMeta({ root, appDir, env: {}, now })).toThrow('run the build first');
  });
});
