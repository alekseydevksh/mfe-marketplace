import { loadRemote } from '@module-federation/enhanced/runtime';
import type { RemoteModuleId, RemoteModules } from '@mp/contracts/remotes';

import { registerRemotesFromRegistry } from './registry';

/**
 * Loads one exposed module of a remote, typed by `@mp/contracts` (design.md 3.3).
 * Waits for the registry, so callers do not care about start-up order.
 * Throws when the remote cannot be loaded or the module is missing.
 */
export async function loadRemoteModule<K extends RemoteModuleId>(id: K): Promise<RemoteModules[K]> {
  await registerRemotesFromRegistry();
  const loaded = await loadRemote<RemoteModules[K]>(id);
  if (loaded === null || loaded === undefined) {
    throw new Error(`Remote module "${id}" could not be loaded`);
  }
  return loaded;
}
