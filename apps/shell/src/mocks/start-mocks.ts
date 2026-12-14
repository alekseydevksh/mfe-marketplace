import type { MocksModule } from '@mp/contracts/remotes';

import { loadRemoteModule } from '../remotes/load-remote-module';

/** Remotes that expose `./mocks`. The header has no API of its own. */
export const MOCK_REMOTES = ['catalog', 'cart'] as const;
export type MockRemoteName = (typeof MOCK_REMOTES)[number];

/** A remote that does not answer within this time is skipped, so one slow remote cannot block first paint. */
export const MOCKS_LOAD_TIMEOUT_MS = 5000;

export interface MockWorker {
  start: (options?: {
    serviceWorker?: { url?: string };
    onUnhandledFrame?: 'bypass' | 'warn' | 'error';
  }) => Promise<unknown>;
  use: (...handlers: MocksModule['handlers']) => void;
}

export interface StartMocksOptions {
  /** Loads `<remote>/mocks`. Defaults to the Module Federation runtime. */
  loadMocks?: (remote: MockRemoteName) => Promise<MocksModule>;
  /** Creates the worker. Defaults to `setupWorker` from `msw/browser`. */
  createWorker?: () => Promise<MockWorker>;
  timeoutMs?: number;
}

async function createBrowserWorker(): Promise<MockWorker> {
  const { setupWorker } = await import('msw/browser');
  return setupWorker();
}

function loadRemoteMocks(remote: MockRemoteName): Promise<MocksModule> {
  return loadRemoteModule(`${remote}/mocks` as const);
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms} ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * Starts the one MSW worker of the page, then registers the handlers of every remote that
 * answers (mock-api spec, Ownership and placement; design.md 6.4). Call it before the first render,
 * so the first request is already mocked. A remote that is down is skipped with a console warning.
 * Returns the names of the remotes whose handlers were registered.
 */
export async function startMocks(options: StartMocksOptions = {}): Promise<MockRemoteName[]> {
  const {
    loadMocks = loadRemoteMocks,
    createWorker = createBrowserWorker,
    timeoutMs = MOCKS_LOAD_TIMEOUT_MS,
  } = options;

  const worker = await createWorker();
  // A worker that never activates must not keep the shell blank (a remote must not break the shell).
  await withTimeout(
    worker.start({
      serviceWorker: { url: '/mockServiceWorker.js' },
      // Static assets and remote bundles are not API calls, so do not warn about them.
      onUnhandledFrame: 'bypass',
    }),
    timeoutMs,
    'mock worker start',
  );

  const registered: MockRemoteName[] = [];
  await Promise.all(
    MOCK_REMOTES.map(async (remote) => {
      const loading = loadMocks(remote);
      try {
        const mocks = await withTimeout(loading, timeoutMs, `${remote}/mocks`);
        worker.use(...mocks.handlers);
        registered.push(remote);
      } catch (error: unknown) {
        console.warn(`[shell] skipping mocks of "${remote}" for now`, error);
        // A slow remote still gets mocked once it answers, instead of being dropped for good.
        loading.then(
          (mocks) => {
            worker.use(...mocks.handlers);
            console.info(`[shell] registered late mocks of "${remote}"`);
          },
          () => undefined,
        );
      }
    }),
  );
  registered.sort((x, y) => MOCK_REMOTES.indexOf(x) - MOCK_REMOTES.indexOf(y));
  return registered;
}

/** `PUBLIC_ENABLE_MOCKS` is on unless it is set to `false` (design.md 3.8). */
export function mocksEnabled(value: string | undefined): boolean {
  return (value ?? 'true').toLowerCase() !== 'false';
}
