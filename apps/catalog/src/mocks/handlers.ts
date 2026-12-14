import type { Product } from '@mp/contracts';
import { http, HttpResponse, type RequestHandler } from 'msw';

import { defaultWait, latencyFor, readMockMode, type Wait } from './mock-mode';
import { countCategories, queryProducts } from './query';
import { PRODUCTS } from './seed';

export interface CatalogHandlerOptions {
  products?: readonly Product[];
  /** Replaces the latency wait. Tests pass a no-op. */
  wait?: Wait;
}

/**
 * MSW handlers for the catalog API (mock-api spec: Product endpoints, Realistic behavior).
 * Every call waits a random 300 to 600 ms, or about 2.5 s in `slow` mode, and answers 500 in
 * `error` mode. The mode is read per request, so changing `localStorage['mp:mock']` applies at once.
 */
export function createCatalogHandlers(options: CatalogHandlerOptions = {}): RequestHandler[] {
  const products = options.products ?? PRODUCTS;
  const wait = options.wait ?? defaultWait;

  /** Applies latency and the error switch. Returns an error response, or undefined to continue. */
  async function applyMockMode(): Promise<Response | undefined> {
    const mode = readMockMode();
    await wait(latencyFor(mode));
    return mode === 'error'
      ? HttpResponse.json({ message: 'Mocked server error' }, { status: 500 })
      : undefined;
  }

  return [
    http.get('/api/products', async ({ request }) => {
      const failure = await applyMockMode();
      if (failure) return failure;
      const params = new URL(request.url).searchParams;
      return HttpResponse.json(
        queryProducts(products, {
          q: params.get('q') ?? undefined,
          category: params.get('category') ?? undefined,
          sort: params.get('sort') ?? undefined,
          page: params.get('page') ?? undefined,
          pageSize: params.get('pageSize') ?? undefined,
        }),
      );
    }),
    http.get('/api/products/:id', async ({ params }) => {
      const failure = await applyMockMode();
      if (failure) return failure;
      const product = products.find((item) => item.id === params.id);
      return product
        ? HttpResponse.json(product)
        : HttpResponse.json({ message: 'Product not found' }, { status: 404 });
    }),
    http.get('/api/categories', async () => {
      const failure = await applyMockMode();
      return failure ?? HttpResponse.json(countCategories(products));
    }),
  ];
}
