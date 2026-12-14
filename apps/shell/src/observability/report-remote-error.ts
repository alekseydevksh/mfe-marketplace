import * as Sentry from '@sentry/react';

import { getRemoteVersion } from './remote-version';

/** Remote name of an id such as `catalog/Routes`. */
export function remoteOf(id: string): string {
  return id.split('/')[0] ?? id;
}

/**
 * Reports an error caught by a `RemoteBoundary`, tagged with the remote, its version and the module
 * (design.md 6.5). Without Sentry the capture is a no-op. This never throws and never blocks the UI:
 * the version lookup runs in the background.
 */
const reported = new WeakSet<Error>();

export function reportRemoteError(
  id: string,
  error: Error,
  extra: { kind: 'load' | 'render'; componentStack?: string | null } = { kind: 'render' },
): void {
  // StrictMode calls `componentDidCatch` twice for one error in development.
  if (reported.has(error)) return;
  reported.add(error);
  // A debug module that is missing is not a production problem: remotes built without
  // `PUBLIC_ENABLE_DEBUG=true` do not expose it, so its load error would only add noise.
  if (id.endsWith('/DebugCrash') && extra.kind === 'load') return;
  const remote = remoteOf(id);
  void getRemoteVersion(remote)
    .then((remoteVersion) => {
      Sentry.captureException(error, {
        tags: { remote, remote_version: remoteVersion, module: id, error_kind: extra.kind },
        ...(extra.componentStack
          ? { contexts: { react: { componentStack: extra.componentStack } } }
          : {}),
      });
    })
    .catch(() => undefined);
}
