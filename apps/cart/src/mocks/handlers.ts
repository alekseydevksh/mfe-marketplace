import { http, HttpResponse, type RequestHandler } from 'msw';

import { fieldErrorsFrom, OrderRequestSchema } from '../api/orders';
import { computeTotals } from '../store/pricing';
import { defaultWait, latencyFor, readMockMode, type Wait } from './mock-mode';

export interface CartHandlerOptions {
  /** Replaces the latency wait. Tests pass a no-op. */
  wait?: Wait;
  /** Replaces the order id generator. Tests pass a fixed one. */
  newOrderId?: () => string;
}

function randomOrderId(): string {
  return `MP-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

/**
 * MSW handlers owned by the cart (mock-api spec, Order endpoint, Realistic behavior).
 * `POST /api/orders` answers `201 { orderId, totalCents }` or `422 { errors }`, waits 300 to
 * 600 ms (about 2.5 s in `slow` mode) and answers 500 in `error` mode.
 */
export function createCartHandlers(options: CartHandlerOptions = {}): RequestHandler[] {
  const wait = options.wait ?? defaultWait;
  const newOrderId = options.newOrderId ?? randomOrderId;

  return [
    http.post('/api/orders', async ({ request }) => {
      const mode = readMockMode();
      await wait(latencyFor(mode));
      if (mode === 'error') {
        return HttpResponse.json({ message: 'Mocked server error' }, { status: 500 });
      }

      const body: unknown = await request.json().catch(() => null);
      const parsed = OrderRequestSchema.safeParse(body);
      if (!parsed.success) {
        return HttpResponse.json({ errors: fieldErrorsFrom(parsed.error) }, { status: 422 });
      }
      const { totalCents } = computeTotals(
        parsed.data.items.map((item) => ({ ...item, title: item.productId, imageUrl: '' })),
      );
      return HttpResponse.json({ orderId: newOrderId(), totalCents }, { status: 201 });
    }),
  ];
}
