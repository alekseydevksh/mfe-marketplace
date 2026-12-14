import { on } from '@mp/contracts';
import * as Sentry from '@sentry/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { setupContracts } from './contracts-setup';

vi.mock('@sentry/react', () => ({ addBreadcrumb: vi.fn() }));

describe('setupContracts', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.mocked(Sentry.addBreadcrumb).mockClear();
  });
  afterEach(() => vi.restoreAllMocks());

  it('Contract violations become breadcrumbs without the payload', () => {
    setupContracts();
    const off = on('cart:add', () => undefined);
    window.dispatchEvent(
      new CustomEvent('mp:cart:add', { detail: { v: 1, email: 'a@b.c', productId: 7 } }),
    );
    off();

    expect(Sentry.addBreadcrumb).toHaveBeenCalled();
    const crumb = vi.mocked(Sentry.addBreadcrumb).mock.calls[0]?.[0];
    expect(crumb).toMatchObject({ category: 'contracts', level: 'warning' });
    expect(JSON.stringify(crumb)).not.toContain('a@b.c');
    expect((crumb as { message: string }).message).toBe(
      'Invalid cart:add (receive): invalid-payload',
    );
  });
});
