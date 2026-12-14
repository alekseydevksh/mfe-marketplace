import type { ComponentModule } from '@mp/contracts/remotes';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RemoteBoundary, type RemoteLoader } from './RemoteBoundary';

const header: ComponentModule = { default: () => <p>Header is here</p> };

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
    render(<RemoteBoundary id="header/Header" load={load} />);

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
    render(<RemoteBoundary id="header/Header" load={load} />);

    expect((await screen.findByRole('alert')).textContent).toContain(
      'Could not load header/Header',
    );
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
  });

  it('Recovery: Retry loads the remote again without a page reload', async () => {
    const load = vi
      .fn<RemoteLoader>()
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValueOnce(header);
    render(<RemoteBoundary id="header/Header" load={load} />);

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
    render(<RemoteBoundary id="header/Header" load={load} />);

    const retry = await screen.findByRole('button', { name: 'Retry' });
    broken = false;
    fireEvent.click(retry);

    expect(await screen.findByText('Recovered')).toBeTruthy();
  });
});
