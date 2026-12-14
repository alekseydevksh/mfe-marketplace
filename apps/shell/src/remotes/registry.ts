import { init, registerRemotes } from '@module-federation/enhanced/runtime';

/** Remote ids the shell may register. Unknown keys in `remotes.json` are ignored. */
export const REMOTE_NAMES = ['header', 'catalog', 'cart'] as const;
export type RemoteName = (typeof REMOTE_NAMES)[number];

export type RemoteRegistry = Partial<Record<RemoteName, { manifest: string }>>;

export const REMOTES_URL = '/remotes.json';

/**
 * Checks the shape of `remotes.json`: an object whose known keys hold `{ manifest: string }`.
 * A malformed entry is skipped with a warning, so one typo cannot take the other remotes down.
 * Written by hand because the shell does not depend on Zod (design.md 6.1: libraries are not shared).
 */
export function parseRemoteRegistry(data: unknown): RemoteRegistry {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    throw new Error('remotes.json must be an object');
  }
  const registry: RemoteRegistry = {};
  for (const name of REMOTE_NAMES) {
    const entry = (data as Record<string, unknown>)[name];
    if (entry === undefined) continue;
    const manifest =
      typeof entry === 'object' && entry !== null
        ? (entry as Record<string, unknown>).manifest
        : undefined;
    if (typeof manifest !== 'string' || manifest === '') {
      console.warn(`[shell] remotes.json: skipping "${name}", it needs a "manifest" URL`);
      continue;
    }
    registry[name] = { manifest };
  }
  return registry;
}

export async function fetchRemoteRegistry(url: string = REMOTES_URL): Promise<RemoteRegistry> {
  // `no-store`: a stale list would load stale remotes after a deploy (design.md section 7, item 5).
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`Could not load ${url} (HTTP ${response.status})`);
  }
  return parseRemoteRegistry(await response.json());
}

let registration: Promise<void> | undefined;

/**
 * Loads `remotes.json` and registers every remote with the Module Federation runtime.
 * Safe to call many times: the work runs once. A failure is not cached, so a later call retries.
 */
export function registerRemotesFromRegistry(url: string = REMOTES_URL): Promise<void> {
  registration ??= (async () => {
    const registry = await fetchRemoteRegistry(url);
    init({ name: 'shell', remotes: [] });
    registerRemotes(
      Object.entries(registry).map(([name, { manifest }]) => ({ name, entry: manifest })),
    );
  })().catch((error: unknown) => {
    registration = undefined;
    throw error;
  });
  return registration;
}

/** Test helper: forget the cached registration. */
export function resetRegistryForTests(): void {
  registration = undefined;
}
