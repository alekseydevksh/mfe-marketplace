import type { ComponentModule, RemoteModuleId, RemoteModules } from '@mp/contracts/remotes';
import { Button, Spinner } from '@mp/ui';
import {
  Component,
  type ComponentType,
  type ErrorInfo,
  lazy,
  type ReactNode,
  Suspense,
  useState,
} from 'react';

import { loadRemoteModule } from './load-remote-module';

/** Ids of remote modules whose default export is a React component. */
export type ComponentRemoteId = {
  [K in RemoteModuleId]: RemoteModules[K] extends ComponentModule ? K : never;
}[RemoteModuleId];

export type RemoteLoader = (id: ComponentRemoteId) => Promise<ComponentModule>;

export interface RemoteBoundaryProps {
  /** The remote module to render, for example `header/Header`. */
  id: ComponentRemoteId;
  /** Shown while the module loads. */
  loading?: ReactNode;
  /** Shown when loading or rendering fails. `retry` tries again without a page reload. */
  fallback?: (state: { error: Error; retry: () => void }) => ReactNode;
  /** Loader override for tests. Defaults to the Module Federation runtime. */
  load?: RemoteLoader;
}

interface ErrorBoundaryProps {
  fallback: (error: Error) => ReactNode;
  children: ReactNode;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, { error: Error | null }> {
  override state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: unknown): { error: Error } {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    // Sentry capture with remote tags is added in Step 17.
    console.error('[RemoteBoundary]', error, info.componentStack);
  }

  override render(): ReactNode {
    return this.state.error ? this.props.fallback(this.state.error) : this.props.children;
  }
}

function createRemoteComponent(id: ComponentRemoteId, load: RemoteLoader): ComponentType {
  return lazy(async () => ({ default: (await load(id)).default }));
}

function DefaultFallback({ id, retry }: { id: string; retry: () => void }) {
  return (
    <div role="alert">
      <p>Could not load {id}.</p>
      <Button variant="secondary" onClick={retry}>
        Retry
      </Button>
    </div>
  );
}

/**
 * Renders one remote module with a loading state and an error state with Retry.
 * `id` and `load` are read when the component mounts, so keep them stable (give the boundary a
 * `key` to switch remotes). A failing remote only affects its own slot (shell spec, Remote isolation).
 * Per-remote fallbacks, backoff and load versus render errors are added in Step 16.
 */
export function RemoteBoundary({
  id,
  loading = <Spinner label={`Loading ${id}`} />,
  fallback,
  load = loadRemoteModule,
}: RemoteBoundaryProps) {
  // A new `lazy` component is the only way to load again after a failure.
  // The attempt number is the boundary key, so Retry also clears the error.
  const [attempt, setAttempt] = useState(() => ({
    n: 0,
    Remote: createRemoteComponent(id, load),
  }));
  const retry = () =>
    setAttempt((prev) => ({ n: prev.n + 1, Remote: createRemoteComponent(id, load) }));
  const { Remote } = attempt;

  return (
    <ErrorBoundary
      key={attempt.n}
      fallback={(error) =>
        fallback ? fallback({ error, retry }) : <DefaultFallback id={id} retry={retry} />
      }
    >
      <Suspense fallback={loading}>
        <Remote />
      </Suspense>
    </ErrorBoundary>
  );
}
