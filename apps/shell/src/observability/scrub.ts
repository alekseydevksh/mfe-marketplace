/** Placeholder that replaces a scrubbed value. */
export const REDACTED = '[redacted]';

// Checkout fields that identify a person: `email` and `address` (shell spec, Error reporting).
// Matching is by key name and case-insensitive, so `shippingAddress` and `Email` are caught too.
const SENSITIVE_KEY = /e-?mail|address/i;

// An email inside free text, also in its URL-encoded form (`a%40b.com`).
// The quantifiers are bounded: an unbounded run makes a long string with no `@` quadratic.
const EMAIL_IN_TEXT =
  /[a-z0-9._%+-]{1,64}(?:@|%40)[a-z0-9-]{1,63}(?:\.[a-z0-9-]{1,63}){0,8}\.[a-z]{2,24}/gi;

// A query parameter or form field whose name is sensitive: `?address=1+Main+St`, `email=a`.
const SENSITIVE_PARAM =
  /([?&;]|^)([^=&#;\s]{0,64}(?:e-?mail|address)[^=&#;\s]{0,64})=([^&#;\s]*)/gi;

const MAX_DEPTH = 8;

/** Removes emails and sensitive query parameters from free text, URLs and messages. */
export function scrubText(text: string): string {
  return text.replace(SENSITIVE_PARAM, `$1$2=${REDACTED}`).replace(EMAIL_IN_TEXT, REDACTED);
}

function scrubString(value: string): string {
  // Request bodies often arrive as a JSON string.
  const trimmed = value.trimStart();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      return JSON.stringify(scrubValue(JSON.parse(value) as unknown, 0));
    } catch {
      // Not JSON after all: treat it as text.
    }
  }
  return scrubText(value);
}

function scrubValue(value: unknown, depth: number): unknown {
  if (typeof value === 'string') return scrubString(value);
  if (typeof value !== 'object' || value === null || depth > MAX_DEPTH) return value;
  if (Array.isArray(value)) return value.map((item) => scrubValue(item, depth + 1));
  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    result[key] = SENSITIVE_KEY.test(key) ? REDACTED : scrubValue(item, depth + 1);
  }
  return result;
}

/** Returns a copy of `value` with `email` and `address` fields and emails in text replaced. Never mutates the input. */
export function scrubPii<T>(value: T): T {
  return scrubValue(value, 0) as T;
}

interface Scrubbable {
  message?: string | undefined;
  request?:
    | {
        url?: string | undefined;
        data?: unknown;
        headers?: unknown;
        cookies?: unknown;
        query_string?: unknown;
      }
    | undefined;
  transaction?: string | undefined;
  exception?:
    | {
        values?:
          | {
              value?: string | undefined;
              stacktrace?: { frames?: { vars?: unknown }[] | undefined };
            }[]
          | undefined;
      }
    | undefined;
  breadcrumbs?: { data?: unknown; message?: string | undefined }[] | undefined;
  tags?: unknown;
  extra?: unknown;
  contexts?: unknown;
  user?: unknown;
}

type ExceptionValue = NonNullable<NonNullable<Scrubbable['exception']>['values']>[number];

/** Exception text and the local variables of each stack frame. */
function scrubException(item: ExceptionValue): ExceptionValue {
  const frames = item.stacktrace?.frames;
  return {
    ...item,
    ...(item.value === undefined ? {} : { value: scrubText(item.value) }),
    ...(item.stacktrace && frames
      ? {
          stacktrace: {
            ...item.stacktrace,
            frames: frames.map((frame) =>
              frame.vars === undefined ? frame : { ...frame, vars: scrubPii(frame.vars) },
            ),
          },
        }
      : {}),
  };
}

/**
 * Removes PII from an event before it is sent: messages, exception text, the request (URL, query,
 * body, headers), breadcrumbs, tags, extra and contexts. The user object and cookies are dropped:
 * the demo has no accounts.
 */
export function scrubEvent<E extends Scrubbable>(event: E): E {
  const copy = { ...event };
  if (copy.message !== undefined) copy.message = scrubText(copy.message);
  if (copy.transaction !== undefined) copy.transaction = scrubText(copy.transaction);
  if (copy.exception?.values) {
    copy.exception = {
      ...copy.exception,
      values: copy.exception.values.map((item) => scrubException(item)),
    };
  }
  if (copy.request) {
    const { cookies: _cookies, ...request } = copy.request;
    copy.request = {
      ...request,
      ...(request.url === undefined ? {} : { url: scrubText(request.url) }),
      data: scrubPii(request.data),
      headers: scrubPii(request.headers),
      query_string: scrubPii(request.query_string),
    };
  }
  if (copy.breadcrumbs) {
    copy.breadcrumbs = copy.breadcrumbs.map((crumb) => scrubBreadcrumb(crumb));
  }
  if (copy.tags) copy.tags = scrubPii(copy.tags);
  if (copy.extra) copy.extra = scrubPii(copy.extra);
  if (copy.contexts) copy.contexts = scrubPii(copy.contexts);
  delete copy.user;
  return copy;
}

/** Same for a single breadcrumb, used by `beforeBreadcrumb`: message and data. */
export function scrubBreadcrumb<B extends { data?: unknown; message?: string | undefined }>(
  breadcrumb: B,
): B {
  const copy = { ...breadcrumb };
  if (copy.message !== undefined) copy.message = scrubText(copy.message);
  if (copy.data !== undefined) copy.data = scrubPii(copy.data);
  return copy;
}

/** A streamed span (`beforeSendSpan` in SDK 11). Fetch spans carry URLs, so the name and attributes are scrubbed. */
export function scrubSpan<S extends { name: string; attributes?: unknown }>(span: S): S {
  return { ...span, name: scrubText(span.name), attributes: scrubPii(span.attributes) };
}
