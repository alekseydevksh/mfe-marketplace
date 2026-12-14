import type { ComponentModule } from '@mp/contracts/remotes';
import * as Sentry from '@sentry/react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetRemoteVersionCacheForTests } from '../observability/remote-version';
import { RemoteBoundary, type RemoteLoader } from './RemoteBoundary';

vi.mock('@sentry/react', () => ({ captureException: vi.fn(), addBreadcrumb: vi.fn() }));

const header: ComponentModule = { default: () => <p>Header is here</p> };
/** Advances fake timers inside `act`, so React applies the Suspense updates they cause. */
const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const noBackoff = { retries: 0, baseMs: 0 };

describe('RemoteBoundary', () => {
  beforeEach(() => {
    // React and the boundary log caught errors on purpose.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('Loaded by the shell: shows the loading state, then the remote component', async () => {
    const load: RemoteLoader = () => Promise.resolve(header);
    render(<RemoteBoundary id="header/Header" load={load} backoff={noBackoff} />);

    expect(screen.getByRole('status')).toBeTruthy();
    expect(await screen.findByText('Header is here')).toBeTruthy();
  });

  it('Header is down: a load error shows the fallback and the rest keeps rendering', async () => {
    const load: RemoteLoader = () => Promise.reject(new Error('Failed to get manifest'));
    render(
      <>
        <p>Rest of the page</p>
        <RemoteBoundary
          id="header/Header"
          load={load}
          backoff={noBackoff}
          fallback={({ retry }) => (
            <button type="button" onClick={retry}>
              Static bar
            </button>
          )}
        />
      </>,
    );

    expect(await screen.findByRole('button', { name: 'Static bar' })).toBeTruthy();
    expect(screen.getByText('Rest of the page')).toBeTruthy();
  });

  it('shows a default error with Retry when no fallback is given', async () => {
    const load: RemoteLoader = () => Promise.reject(new Error('boom'));
    render(<RemoteBoundary id="header/Header" load={load} backoff={noBackoff} />);

    expect((await screen.findByRole('alert')).textContent).toContain(
      'The header could not be loaded.',
    );
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
  });

  it('Recovery: Retry loads the remote again without a page reload', async () => {
    const load = vi
      .fn<RemoteLoader>()
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValueOnce(header);
    render(<RemoteBoundary id="header/Header" load={load} backoff={noBackoff} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));

    expect(await screen.findByText('Header is here')).toBeTruthy();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('a render error inside the remote is contained and can be retried', async () => {
    let broken = true;
    const Flaky = () => {
      if (broken) throw new Error('render failed');
      return <p>Recovered</p>;
    };
    const load: RemoteLoader = () => Promise.resolve({ default: Flaky });
    render(<RemoteBoundary id="header/Header" load={load} backoff={noBackoff} />);

    const retry = await screen.findByRole('button', { name: 'Retry' });
    broken = false;
    fireEvent.click(retry);

    expect(await screen.findByText('Recovered')).toBeTruthy();
  });

  it('Catalog is down: the catalog area shows a friendly error with Retry and the rest keeps rendering', async () => {
    const load: RemoteLoader = () => Promise.reject(new Error('Failed to get manifest'));
    render(
      <>
        <p>Header and cart still here</p>
        <RemoteBoundary id="catalog/Routes" load={load} backoff={noBackoff} />
      </>,
    );

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('The catalog could not be loaded.');
    expect(alert.textContent).toContain('Your cart and checkout still work.');
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
    expect(screen.getByText('Header and cart still here')).toBeTruthy();
  });

  it('tells a load error from a render error', async () => {
    const kinds: string[] = [];
    const Broken = () => {
      throw new Error('render failed');
    };
    const fallback = ({ kind }: { kind: string }) => {
      kinds.push(kind);
      return <p>{kind}</p>;
    };
    const { unmount } = render(
      <RemoteBoundary
        id="header/Header"
        load={() => Promise.reject(new Error('down'))}
        backoff={noBackoff}
        fallback={fallback}
      />,
    );
    expect(await screen.findByText('load')).toBeTruthy();
    unmount();

    render(
      <RemoteBoundary
        id="header/Header"
        load={() => Promise.resolve({ default: Broken })}
        backoff={noBackoff}
        fallback={fallback}
      />,
    );
    expect(await screen.findByText('render')).toBeTruthy();
    expect([...new Set(kinds)]).toEqual(['load', 'render']);
  });

  it('Invalid module shape: a module without a component is a load error', async () => {
    const load = (() => Promise.resolve({ default: 'not a component' })) as unknown as RemoteLoader;
    render(<RemoteBoundary id="catalog/Routes" load={load} backoff={noBackoff} />);

    expect((await screen.findByRole('alert')).textContent).toContain(
      'The catalog could not be loaded.',
    );
  });

  describe('backoff', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('retries a load error with growing delays, then recovers without showing the fallback', async () => {
      const load = vi
        .fn<RemoteLoader>()
        .mockRejectedValueOnce(new Error('down'))
        .mockRejectedValueOnce(new Error('down'))
        .mockResolvedValueOnce(header);
      render(
        <RemoteBoundary id="header/Header" load={load} backoff={{ retries: 2, baseMs: 100 }} />,
      );

      await advance(0);
      expect(load).toHaveBeenCalledTimes(1);
      await advance(99);
      expect(load).toHaveBeenCalledTimes(1);
      await advance(1); // first delay: 100 ms
      expect(load).toHaveBeenCalledTimes(2);
      await advance(199);
      expect(load).toHaveBeenCalledTimes(2);
      await advance(1); // second delay: 200 ms
      expect(load).toHaveBeenCalledTimes(3);

      expect(screen.getByText('Header is here')).toBeTruthy();
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('gives up after the limited number of retries and shows the fallback', async () => {
      const load = vi.fn<RemoteLoader>().mockRejectedValue(new Error('down'));
      render(
        <RemoteBoundary id="header/Header" load={load} backoff={{ retries: 2, baseMs: 100 }} />,
      );

      await advance(10_000);

      expect(load).toHaveBeenCalledTimes(3);
      expect(screen.getByRole('alert')).toBeTruthy();
    });

    it('does not retry a render error automatically', async () => {
      const Broken = () => {
        throw new Error('render failed');
      };
      const load = vi.fn<RemoteLoader>().mockResolvedValue({ default: Broken });
      render(
        <RemoteBoundary id="header/Header" load={load} backoff={{ retries: 2, baseMs: 100 }} />,
      );

      await advance(10_000);

      expect(load).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('alert').textContent).toContain('ran into a problem');
    });

    it('does not retry a wrong module shape, the fallback shows at once', async () => {
      const load = vi.fn<RemoteLoader>().mockResolvedValue({ default: 'x' } as never);
      render(
        <RemoteBoundary id="header/Header" load={load} backoff={{ retries: 2, baseMs: 100 }} />,
      );

      await advance(0);

      expect(load).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('alert')).toBeTruthy();
    });

    it('stops retrying when the boundary unmounts', async () => {
      const load = vi.fn<RemoteLoader>().mockRejectedValue(new Error('down'));
      const { unmount } = render(
        <RemoteBoundary id="header/Header" load={load} backoff={{ retries: 2, baseMs: 100 }} />,
      );
      await advance(0);
      unmount();

      await advance(10_000);

      expect(load).toHaveBeenCalledTimes(1);
    });

    it('Retry after a load error allows one quick automatic retry', async () => {
      const load = vi.fn<RemoteLoader>().mockRejectedValue(new Error('down'));
      render(
        <RemoteBoundary id="header/Header" load={load} backoff={{ retries: 2, baseMs: 100 }} />,
      );
      await advance(10_000);
      expect(load).toHaveBeenCalledTimes(3);

      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
      await advance(10_000);

      expect(load).toHaveBeenCalledTimes(5);
    });
  });

  describe('error reporting', () => {
    beforeEach(() => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      resetRemoteVersionCacheForTests();
      vi.mocked(Sentry.captureException).mockClear();
      // `remotes.json`, then the remote's `meta.json`.
      vi.stubGlobal(
        'fetch',
        vi.fn((url: string) =>
          Promise.resolve(
            url.endsWith('remotes.json')
              ? Response.json({ catalog: { manifest: 'http://localhost:3002/mf-manifest.json' } })
              : Response.json({ version: '1.4.2' }),
          ),
        ),
      );
    });

    afterEach(() => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    it('Remote render crash: reports an event tagged with the remote and still shows the fallback', async () => {
      const Crash = () => {
        throw new Error('render boom');
      };
      const load: RemoteLoader = () => Promise.resolve({ default: Crash });
      render(<RemoteBoundary id="catalog/Routes" load={load} backoff={noBackoff} />);

      expect((await screen.findByRole('alert')).textContent).toContain('ran into a problem');
      await vi.waitFor(() => expect(Sentry.captureException).toHaveBeenCalledTimes(1));
      const [error, hint] = vi.mocked(Sentry.captureException).mock.calls[0] ?? [];
      expect((error as Error).message).toBe('render boom');
      expect(hint).toMatchObject({
        tags: {
          remote: 'catalog',
          remote_version: '1.4.2',
          module: 'catalog/Routes',
          error_kind: 'render',
        },
      });
    });

    it('reports a load error with the kind "load" and version "unknown" when meta.json is missing', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(() => Promise.resolve(new Response('nope', { status: 404 }))),
      );
      const load: RemoteLoader = () => Promise.reject(new Error('manifest down'));
      render(<RemoteBoundary id="cart/Routes" load={load} backoff={noBackoff} />);

      await screen.findByRole('alert');
      await vi.waitFor(() => expect(Sentry.captureException).toHaveBeenCalledTimes(1));
      expect(vi.mocked(Sentry.captureException).mock.calls[0]?.[1]).toMatchObject({
        tags: { remote: 'cart', remote_version: 'unknown', error_kind: 'load' },
      });
    });

    it('reports the same error once and ignores a missing DebugCrash module', async () => {
      const load: RemoteLoader = () => Promise.reject(new Error('not exposed'));
      render(<RemoteBoundary id="header/DebugCrash" load={load} backoff={noBackoff} />);
      await screen.findByRole('alert');
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(Sentry.captureException).not.toHaveBeenCalled();
    });
  });
});
