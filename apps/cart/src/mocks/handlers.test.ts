import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { createCartHandlers } from './handlers';
import { latencyFor, MOCK_STORAGE_KEY, readMockMode } from './mock-mode';

const server = setupServer(
  ...createCartHandlers({ wait: () => Promise.resolve(), newOrderId: () => 'MP-TEST01' }),
);
beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  localStorage.clear();
});
afterAll(() => {
  server.close();
});

const valid = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  address: '1 Analytical Way, London',
  items: [{ productId: 'p1', quantity: 2, unitPriceCents: 4000 }],
};

function post(body: unknown): Promise<Response> {
  return fetch('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('POST /api/orders mock', () => {
  it('Invalid body: a missing email answers 422 with an email error', async () => {
    const { email: _email, ...withoutEmail } = valid;
    const response = await post(withoutEmail);
    expect(response.status).toBe(422);
    const body = (await response.json()) as { errors: Record<string, string> };
    expect(body.errors.email).toBeTruthy();
  });

  it('answers 201 with the order id and the total including shipping, in cents', async () => {
    const response = await post(valid);
    expect(response.status).toBe(201);
    // 2 x 4000 = 8000 subtotal, below 10000, so 750 shipping.
    expect(await response.json()).toEqual({ orderId: 'MP-TEST01', totalCents: 8750 });
  });

  it('ships free at a subtotal of exactly 10000', async () => {
    const response = await post({
      ...valid,
      items: [{ productId: 'p1', quantity: 1, unitPriceCents: 10000 }],
    });
    expect(await response.json()).toEqual({ orderId: 'MP-TEST01', totalCents: 10000 });
  });

  it('rejects an order without items', async () => {
    expect((await post({ ...valid, items: [] })).status).toBe(422);
  });

  it('Error mode: every call answers 500 when mp:mock is error', async () => {
    localStorage.setItem(MOCK_STORAGE_KEY, 'error');
    expect((await post(valid)).status).toBe(500);
  });

  it('can be overridden per test', async () => {
    server.use(http.post('/api/orders', () => HttpResponse.json({}, { status: 503 })));
    expect((await post(valid)).status).toBe(503);
    server.resetHandlers();
  });
});

describe('mock mode', () => {
  it('reads normal, slow and error, and falls back to normal', () => {
    expect(readMockMode()).toBe('normal');
    localStorage.setItem(MOCK_STORAGE_KEY, 'slow');
    expect(readMockMode()).toBe('slow');
    localStorage.setItem(MOCK_STORAGE_KEY, 'nonsense');
    expect(readMockMode()).toBe('normal');
  });

  it('uses 300 to 600 ms normally and about 2.5 s when slow', () => {
    expect(latencyFor('normal', () => 0)).toBe(300);
    expect(latencyFor('normal', () => 1)).toBe(600);
    expect(latencyFor('slow')).toBe(2500);
  });
});
