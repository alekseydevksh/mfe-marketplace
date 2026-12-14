import type { HTMLAttributes } from 'react';

export const DEFAULT_CURRENCY = 'USD';
export const DEFAULT_LOCALE = 'en-US';

/**
 * Formats integer cents as currency with `Intl.NumberFormat`. All money in the project is
 * integer cents (project.md); this is the only place that turns cents into text.
 */
export function formatPrice(
  cents: number,
  { currency = DEFAULT_CURRENCY, locale = DEFAULT_LOCALE } = {},
): string {
  if (!Number.isSafeInteger(cents)) {
    throw new RangeError(`Price expects integer cents, received ${String(cents)}`);
  }
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(cents / 100);
}

export interface PriceProps extends HTMLAttributes<HTMLSpanElement> {
  /** Amount in integer cents. */
  cents: number;
  currency?: string;
  locale?: string;
}

/**
 * Throws a `RangeError` for non-integer cents or an invalid currency code, on purpose: a float
 * here is a bug upstream (contracts validate integer cents) and must not be shown as a wrong
 * amount. Every remote renders inside `RemoteBoundary`, which contains the failure.
 */
export function Price({ cents, currency, locale, ...rest }: PriceProps) {
  return <span {...rest}>{formatPrice(cents, { currency, locale })}</span>;
}
