import type { ComponentModule } from '@mp/contracts/remotes';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { RemoteLoader } from '../remotes/RemoteBoundary';
import { AboutPage } from './AboutPage';

vi.mock('@sentry/react', () => ({ captureException: vi.fn() }));

const NO_BUILD_INFO = () => new Promise<never>(() => undefined);

describe('AboutPage debug section', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('offline'))),
    );
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('is hidden unless debug is enabled', () => {
    render(<AboutPage debug={false} loadBuildInfo={NO_BUILD_INFO} />);
    expect(screen.getByRole('heading', { name: 'About' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /crash/i })).toBeNull();
  });

  it('shows the build info table next to the heading', async () => {
    render(<AboutPage debug={false} loadBuildInfo={() => Promise.resolve([])} />);
    expect(await screen.findByRole('table')).toBeTruthy();
  });

  it('crashes one remote inside its boundary and keeps the page alive', async () => {
    const Crash = () => {
      throw new Error('debug boom');
    };
    const load: RemoteLoader = () => Promise.resolve({ default: Crash } satisfies ComponentModule);
    render(<AboutPage debug loadRemote={load} loadBuildInfo={NO_BUILD_INFO} />);

    fireEvent.click(screen.getByRole('button', { name: 'Crash catalog' }));

    expect((await screen.findByRole('alert')).textContent).toContain('The catalog');
    expect(screen.getByRole('button', { name: 'Crash header' })).toBeTruthy();
  });
});
