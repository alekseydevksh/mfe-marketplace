import { metaUrlFor } from '../observability/remote-version';
import { fetchRemoteRegistry, REMOTE_NAMES, REMOTES_URL } from '../remotes/registry';

/** The content of a `meta.json` written by `scripts/write-meta.mjs`. */
export interface BuildMeta {
  name: string;
  version: string;
  gitSha: string;
  builtAt: string;
  uiVersion: string;
  contractsVersion: string;
}

export type BuildInfoRow =
  { id: string; status: 'ok'; meta: BuildMeta } | { id: string; status: 'unavailable' };

/** The shell is listed first, then the remotes in a fixed order. */
export const BUILD_INFO_IDS = ['shell', ...REMOTE_NAMES] as const;

const META_KEYS = [
  'name',
  'version',
  'gitSha',
  'builtAt',
  'uiVersion',
  'contractsVersion',
] as const satisfies readonly (keyof BuildMeta)[];

/** Returns the meta when every field is a non-empty string, otherwise undefined. */
export function parseBuildMeta(data: unknown): BuildMeta | undefined {
  if (typeof data !== 'object' || data === null) return undefined;
  const record = data as Record<string, unknown>;
  for (const key of META_KEYS) {
    if (typeof record[key] !== 'string' || record[key] === '') return undefined;
  }
  return Object.fromEntries(META_KEYS.map((key) => [key, record[key]])) as unknown as BuildMeta;
}

async function fetchMeta(url: string, signal: AbortSignal | undefined): Promise<BuildMeta> {
  const response = await fetch(url, { cache: 'no-store', signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const meta = parseBuildMeta(await response.json());
  if (!meta) throw new Error('invalid meta.json');
  return meta;
}

/**
 * One row per app. A failed fetch, a bad status or a broken file makes that row `unavailable`
 * and nothing else (shell spec, "Build info page"). If `remotes.json` cannot be read, every
 * remote row is unavailable and the shell row still shows.
 */
export async function loadBuildInfo(signal?: AbortSignal): Promise<BuildInfoRow[]> {
  const registry = await fetchRemoteRegistry(REMOTES_URL).catch(
    () => ({}) as Record<string, never>,
  );
  const manifests = registry as Partial<Record<string, { manifest: string }>>;
  return Promise.all(
    BUILD_INFO_IDS.map(async (id): Promise<BuildInfoRow> => {
      try {
        const url = id === 'shell' ? '/meta.json' : manifests[id]?.manifest;
        if (!url) return { id, status: 'unavailable' };
        const meta = await fetchMeta(id === 'shell' ? url : metaUrlFor(url), signal);
        return { id, status: 'ok', meta };
      } catch {
        return { id, status: 'unavailable' };
      }
    }),
  );
}
