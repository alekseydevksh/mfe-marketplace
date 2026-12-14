import * as Sentry from '@sentry/react';

import { scrubBreadcrumb, scrubEvent, scrubSpan } from './scrub';

/** An env var that is unset or empty counts as missing. */
const nonEmpty = (value: string | undefined): string | undefined =>
  value === undefined || value.trim() === '' ? undefined : value.trim();

export interface SentryEnv {
  PUBLIC_SENTRY_DSN?: string | undefined;
  PUBLIC_SENTRY_ENV?: string | undefined;
  PUBLIC_APP_VERSION?: string | undefined;
}

/** A small share of page loads is traced. Errors are always sent. */
export const TRACES_SAMPLE_RATE = 0.1;

let initialized = false;

/**
 * Initializes Sentry once for the whole page. Remotes never call this (design.md 6.5).
 * Without a DSN nothing is initialized, so nothing is sent and the app behaves the same.
 * Returns whether Sentry is active.
 */
export function initSentry(env: SentryEnv): boolean {
  const dsn = nonEmpty(env.PUBLIC_SENTRY_DSN);
  if (!dsn) return false;
  if (initialized) return true;
  initialized = true;
  const version = nonEmpty(env.PUBLIC_APP_VERSION);

  Sentry.init({
    dsn,
    environment: nonEmpty(env.PUBLIC_SENTRY_ENV) ?? 'development',
    // No version, no release: a made-up `shell@0.0.0` would group events under a wrong release.
    ...(version ? { release: `shell@${version}` } : {}),
    tracesSampleRate: TRACES_SAMPLE_RATE,
    // v11 collects everything unless told otherwise (`sendDefaultPii` is gone). The checkout form
    // holds an email and an address, so turn off user info, cookies and HTTP bodies.
    dataCollection: { userInfo: false, cookies: false, httpBodies: [] },
    beforeSend: (event) => scrubEvent(event),
    beforeBreadcrumb: (breadcrumb) => scrubBreadcrumb(breadcrumb),
    // SDK 11 streams spans instead of transactions, so `beforeSendTransaction` never runs.
    beforeSendSpan: (span) => scrubSpan(span),
  });
  return true;
}

/** Test helper: forget that `init` ran. */
export function resetSentryForTests(): void {
  initialized = false;
}
