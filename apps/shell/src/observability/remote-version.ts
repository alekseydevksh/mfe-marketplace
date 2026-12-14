import { REMOTES_URL } from '../remotes/registry';

export const UNKNOWN_VERSION = 'unknown';

/** A known version is cached this long, so a redeploy during a long session is picked up. */
export const VERSION_TTL_MS = 10 * 60 * 1000;

/** `unknown` is remembered briefly, so repeated errors from a down remote share one lookup. */
export const UNKNOWN_TTL_MS = 5 * 1000;

const cache = new Map<string, { version: Promise<string>; at: number; unknown?: boolean }>();

/** `meta.json` sits next to `mf-manifest.json` in the remote's build output (Step 18 writes it). */
export function metaUrlFor(manifestUrl: string, base: string = location.href): string {
  // `remotes.json` may hold a same-origin path such as `/remotes/catalog/mf-manifest.json`.
  return new URL('meta.json', new URL(manifestUrl, base)).toString();
}

async function manifestUrlOf(remote: string): Promise<string | undefined> {
  const response = await fetch(REMOTES_URL, { cache: 'no-store' });
  if (!response.ok) return undefined;
  const registry = (await response.json()) as Record<string, { manifest?: unknown } | undefined>;
  const manifest = registry[remote]?.manifest;
  return typeof manifest === 'string' ? manifest : undefined;
}

async function fetchVersion(remote: string): Promise<string> {
  try {
    const manifest = await manifestUrlOf(remote);
    if (!manifest) return UNKNOWN_VERSION;
    const response = await fetch(metaUrlFor(manifest), { cache: 'no-store' });
    if (!response.ok) return UNKNOWN_VERSION;
    const meta = (await response.json()) as { version?: unknown };
    return typeof meta.version === 'string' && meta.version !== '' ? meta.version : UNKNOWN_VERSION;
  } catch {
    // A remote that is down also has no meta.json. Reporting must not depend on it.
    return UNKNOWN_VERSION;
  }
}

/**
 * Version of a remote from its `meta.json`, cached per remote for `VERSION_TTL_MS`. A lookup in
 * flight is shared. `unknown` (down, missing or broken file) is kept only for `UNKNOWN_TTL_MS`, so
 * a remote that comes back or is redeployed is read again soon, but a burst of errors is not a
 * burst of requests. Always resolves.
 */
export function getRemoteVersion(remote: string, now: number = Date.now()): Promise<string> {
  const hit = cache.get(remote);
  if (hit && now - hit.at < (hit.unknown ? UNKNOWN_TTL_MS : VERSION_TTL_MS)) return hit.version;
  const version = fetchVersion(remote);
  const entry: { version: Promise<string>; at: number; unknown?: boolean } = {
    version,
    at: now,
  };
  cache.set(remote, entry);
  void version.then((value) => {
    entry.unknown = value === UNKNOWN_VERSION;
  });
  return version;
}

/** Test helper. */
export function resetRemoteVersionCacheForTests(): void {
  cache.clear();
}
