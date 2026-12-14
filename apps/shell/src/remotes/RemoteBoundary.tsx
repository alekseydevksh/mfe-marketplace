import type { ComponentModule, RemoteModuleId, RemoteModules } from '@mp/contracts/remotes';
import { Spinner } from '@mp/ui';
import {
  Component,
  type ComponentType,
  type ErrorInfo,
  lazy,
  type ReactNode,
  Suspense,
  useEffect,
  useState,
} from 'react';

import { reportRemoteError } from '../observability/report-remote-error';
import { loadRemoteModule } from './load-remote-module';
import { assertModuleShape, RemoteLoadError } from './module-shape';
import { type RemoteErrorKind, RemoteFallback } from './RemoteFallback';

/** Ids of remote modules whose default export is a React component. */
export type ComponentRemoteId = {
  [K in RemoteModuleId]: RemoteModules[K] extends ComponentModule ? K : never;
}[RemoteModuleId];

export type RemoteLoader = (id: ComponentRemoteId) => Promise<ComponentModule>;

/** Automatic retries of a failed load: `baseMs`, `2 * baseMs`, `4 * baseMs`, ... for `retries` times. */
export interface Backoff {
  retries: number;
  baseMs: number;
}

export const DEFAULT_BACKOFF: Backoff = { retries: 2, baseMs: 500 };

export interface RemoteBoundaryProps {
  /** The remote module to render, for example `header/Header`. */
  id: ComponentRemoteId;
  /** Shown while the module loads. */
  loading?: ReactNode;
  /**
   * Shown when loading or rendering fails. `kind` tells a load error (fetch, manifest, wrong module
   * shape) from a render error (the remote threw). `retry` tries again without a page reload.
   */
  fallback?: (state: { error: Error; kind: RemoteErrorKind; retry: () => void }) => ReactNode;
  /** Automatic retries of load errors before the fallback shows. Render errors are never retried. */
  backoff?: Backoff;
  /** Loader override for tests. Defaults to the Module Federation runtime. */
  load?: RemoteLoader;
}

interface ErrorBoundaryProps {
  onError: (error: Error, componentStack: string | null | undefined) => void;
  fallback: (error: Error) => ReactNode;
  children: ReactNode;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, { error: Error | null }> {
  override state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: unknown): { error: Error } {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[RemoteBoundary]', error, info.componentStack);
    this.props.onError(error, info.componentStack);
  }

  override render(): ReactNode {
    return this.state.error ? this.props.fallback(this.state.error) : this.props.children;
  }
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Set when the boundary unmounts or a newer attempt replaces this one, so old loaders stop retrying. */
class CancelToken {
  cancelled = false;

  setCancelled(value: boolean): void {
    this.cancelled = value;
  }
}

/** Loads and checks the module. Every failure that leaves here is a `RemoteLoadError`, so it is told apart from render errors. */
async function loadWithBackoff(
  id: ComponentRemoteId,
  load: RemoteLoader,
  { retries, baseMs }: Backoff,
  token: CancelToken,
): Promise<ComponentModule> {
  for (let attempt = 0; ; attempt++) {
    try {
      const mod: unknown = await load(id);
      assertModuleShape(id, mod);
      return mod;
    } catch (error) {
      // A wrong module shape is deterministic: trying again cannot change it, so fail at once.
      if (error instanceof RemoteLoadError) throw error;
      if (attempt >= retries || token.cancelled) throw new RemoteLoadError(id, error);
      await sleep(baseMs * 2 ** attempt);
      if (token.cancelled) throw new RemoteLoadError(id, error);
    }
  }
}

function createRemoteComponent(
  id: ComponentRemoteId,
  load: RemoteLoader,
  backoff: Backoff,
  token: CancelToken,
): ComponentType {
  return lazy(async () => ({ default: (await loadWithBackoff(id, load, backoff, token)).default }));
}

/**
 * Renders one remote module with a loading state and an error state with Retry.
 * `id` and `load` are read when the component mounts, so keep them stable (give the boundary a
 * `key` to switch remotes). A failing remote only affects its own slot (shell spec, Remote isolation).
 * Load errors are retried automatically with exponential backoff, then the fallback shows. The
 * Retry button loads again with at most one quick retry. A render error is not retried automatically.
 */
export function RemoteBoundary({
  id,
  loading = <Spinner label={`Loading ${id}`} />,
  fallback,
  backoff = DEFAULT_BACKOFF,
  load = loadRemoteModule,
}: RemoteBoundaryProps) {
  // A new `lazy` component is the only way to load again after a failure.
  // The attempt number is the boundary key, so Retry also clears the error.
  const [attempt, setAttempt] = useState(() => {
    const token = new CancelToken();
    return { n: 0, token, Remote: createRemoteComponent(id, load, backoff, token) };
  });
  // Cancel the loader of an attempt that is gone (unmount, Retry). Setting the flag back on setup
  // keeps StrictMode's simulated unmount and remount harmless.
  useEffect(() => {
    attempt.token.setCancelled(false);
    return () => {
      attempt.token.setCancelled(true);
    };
  }, [attempt]);
  // The user is waiting after pressing Retry, so allow one quick automatic retry, not the full backoff.
  const retry = () =>
    setAttempt((prev) => {
      const token = new CancelToken();
      const quick = { ...backoff, retries: Math.min(backoff.retries, 1) };
      return { n: prev.n + 1, token, Remote: createRemoteComponent(id, load, quick, token) };
    });
  const { Remote } = attempt;

  return (
    <ErrorBoundary
      key={attempt.n}
      onError={(error, componentStack) =>
        reportRemoteError(id, error, {
          kind: error instanceof RemoteLoadError ? 'load' : 'render',
          componentStack,
        })
      }
      fallback={(error) => {
        const kind: RemoteErrorKind = error instanceof RemoteLoadError ? 'load' : 'render';
        return fallback ? (
          fallback({ error, kind, retry })
        ) : (
          <RemoteFallback id={id} kind={kind} retry={retry} />
        );
      }}
    >
      <Suspense fallback={loading}>
        <Remote />
      </Suspense>
    </ErrorBoundary>
  );
}
