import * as Sentry from '@sentry/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { initSentry, resetSentryForTests } from './sentry';

vi.mock('@sentry/react', () => ({ init: vi.fn() }));

describe('initSentry', () => {
  beforeEach(() => {
    resetSentryForTests();
    vi.mocked(Sentry.init).mockClear();
  });

  it('is a no-op without a DSN: nothing is initialized', () => {
    expect(initSentry({})).toBe(false);
    expect(initSentry({ PUBLIC_SENTRY_DSN: '   ' })).toBe(false);
    expect(Sentry.init).not.toHaveBeenCalled();
  });

  it('initializes once with release shell@version and the environment', () => {
    const env = {
      PUBLIC_SENTRY_DSN: 'https://key@example.invalid/1',
      PUBLIC_SENTRY_ENV: 'demo',
      PUBLIC_APP_VERSION: '1.2.3',
    };
    expect(initSentry(env)).toBe(true);
    expect(initSentry(env)).toBe(true);

    expect(Sentry.init).toHaveBeenCalledTimes(1);
    expect(Sentry.init).toHaveBeenCalledWith(
      expect.objectContaining({
        release: 'shell@1.2.3',
        environment: 'demo',
        tracesSampleRate: 0.1,
        dataCollection: { userInfo: false, cookies: false, httpBodies: [] },
      }),
    );
  });

  it('omits the release when the version is unknown', () => {
    initSentry({ PUBLIC_SENTRY_DSN: 'https://key@example.invalid/1' });
    expect(vi.mocked(Sentry.init).mock.calls[0]?.[0]).not.toHaveProperty('release');
  });

  it('scrubs spans through beforeSendSpan', () => {
    initSentry({ PUBLIC_SENTRY_DSN: 'https://key@example.invalid/1' });
    const options = vi.mocked(Sentry.init).mock.calls[0]?.[0];
    const span = options?.beforeSendSpan?.({
      name: 'GET /o?email=a@b.com',
      attributes: {},
    } as never);
    expect(JSON.stringify(span)).not.toContain('a@b.com');
  });

  it('scrubs events and breadcrumbs through its hooks', () => {
    initSentry({ PUBLIC_SENTRY_DSN: 'https://key@example.invalid/1' });
    const options = vi.mocked(Sentry.init).mock.calls[0]?.[0];
    const event = options?.beforeSend?.({ extra: { email: 'a@b.c' } } as never, {});
    expect(event).toMatchObject({ extra: { email: '[redacted]' } });
    const crumb = options?.beforeBreadcrumb?.({ data: { address: 'x' } }, undefined);
    expect(crumb).toMatchObject({ data: { address: '[redacted]' } });
  });
});
