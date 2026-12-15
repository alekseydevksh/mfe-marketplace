import { describe, expect, it } from 'vitest';

import { REDACTED, scrubBreadcrumb, scrubEvent, scrubPii, scrubSpan, scrubText } from './scrub';

describe('scrubPii', () => {
  it('replaces email and address fields at any depth and keeps the rest', () => {
    const input = {
      name: 'Ada',
      email: 'ada@example.com',
      nested: { shippingAddress: '1 Main St', items: [{ Email: 'x@y.z', sku: 'a' }] },
    };
    expect(scrubPii(input)).toEqual({
      name: 'Ada',
      email: REDACTED,
      nested: { shippingAddress: REDACTED, items: [{ Email: REDACTED, sku: 'a' }] },
    });
    expect(input.email).toBe('ada@example.com');
  });

  it('scrubs a JSON string body and leaves other strings alone', () => {
    const body = JSON.stringify({ email: 'a@b.c', total: 5 });
    expect(JSON.parse(scrubPii(body)) as unknown).toEqual({ email: REDACTED, total: 5 });
    expect(scrubPii('plain text')).toBe('plain text');
    expect(scrubPii('{not json')).toBe('{not json');
  });
});

describe('scrubEvent', () => {
  it('Request bodies and breadcrumbs are scrubbed of email and address fields', () => {
    const event = scrubEvent({
      request: { data: { email: 'a@b.c', address: 'x', qty: 1 }, cookies: { s: '1' } },
      breadcrumbs: [{ data: { address: 'x', url: '/api/orders' }, message: 'POST' }],
      extra: { email: 'a@b.c' },
      user: { email: 'a@b.c' },
    });
    expect(event.request?.data).toEqual({ email: REDACTED, address: REDACTED, qty: 1 });
    expect(event.request?.cookies).toBeUndefined();
    expect(event.breadcrumbs?.[0]?.data).toEqual({ address: REDACTED, url: '/api/orders' });
    expect(event.extra).toEqual({ email: REDACTED });
    expect(event.user).toBeUndefined();
  });
});

describe('scrubText', () => {
  it('removes emails, also URL-encoded, and sensitive query parameters', () => {
    expect(scrubText('Invalid email a@b.com for order 7')).toBe(
      `Invalid email ${REDACTED} for order 7`,
    );
    expect(scrubText('/cart?email=a%40b.com&sort=asc')).toBe(`/cart?email=${REDACTED}&sort=asc`);
    expect(scrubText('/o?shippingAddress=1+Main+St&q=x')).toBe(
      `/o?shippingAddress=${REDACTED}&q=x`,
    );
    expect(scrubText('nothing to see')).toBe('nothing to see');
  });
});

describe('scrubEvent, text fields', () => {
  it('Events carry no email in messages, exception text, URLs, headers, tags or breadcrumb messages', () => {
    const event = scrubEvent({
      message: 'failed for a@b.com',
      exception: { values: [{ value: 'Invalid email a@b.com' }] },
      request: {
        url: 'https://shop.test/cart?email=a@b.com&q=1',
        query_string: 'address=1+Main+St',
        headers: { Referer: 'https://shop.test/?email=a@b.com' },
      },
      breadcrumbs: [{ message: 'POST /api/orders?email=a@b.com', data: { url: '/x?address=y' } }],
      tags: { remote: 'cart', note: 'user a@b.com' },
    });
    expect(JSON.stringify(event)).not.toMatch(/a@b\.com|Main\+St|address=y/);
    expect(event.tags).toMatchObject({ remote: 'cart' });
  });
});

describe('scrubEvent, transaction and frame variables', () => {
  it('scrubs the transaction name and the local variables of stack frames', () => {
    const event = scrubEvent({
      transaction: '/checkout?email=a@b.com',
      exception: { values: [{ stacktrace: { frames: [{ vars: { email: 'a@b.com', n: 1 } }] } }] },
    });
    expect(JSON.stringify(event)).not.toContain('a@b.com');
    expect(event.exception?.values?.[0]?.stacktrace?.frames?.[0]?.vars).toEqual({
      email: REDACTED,
      n: 1,
    });
  });
});

describe('scrubText performance', () => {
  // Linear code needs about 0.1 s here on a laptop, a slow CI runner about 1 s. A quadratic pattern
  // would need minutes, so a generous limit still catches it without making the test flaky.
  it('stays linear on long strings that look almost like a match', () => {
    const start = performance.now();
    scrubText('address'.repeat(30_000));
    scrubText('a'.repeat(200_000));
    scrubText('a.'.repeat(100_000));
    expect(performance.now() - start).toBeLessThan(5000);
  });
});

describe('scrubSpan', () => {
  it('Sampled spans are scrubbed too: name and attributes', () => {
    const span = scrubSpan({
      name: 'GET /api/orders?email=a@b.com',
      attributes: { 'url.full': { type: 'string', value: 'https://x.test/o?email=a@b.com' } },
    });
    expect(JSON.stringify(span)).not.toContain('a@b.com');
  });
});

describe('scrubBreadcrumb', () => {
  it('scrubs data and passes a breadcrumb without data through', () => {
    expect(scrubBreadcrumb({ data: { email: 'a@b.c' } }).data).toEqual({ email: REDACTED });
    const bare = { message: 'hi' };
    expect(scrubBreadcrumb(bare)).toEqual(bare);
  });
});
