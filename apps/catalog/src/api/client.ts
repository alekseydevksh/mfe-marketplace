import { type Product, ProductSchema } from '@mp/contracts';
import { z } from 'zod';

const ProductPageSchema = z.object({
  items: z.array(ProductSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
});
export type ProductPage = z.infer<typeof ProductPageSchema>;

const CategoriesSchema = z.array(
  z.object({ name: z.string().min(1), count: z.number().int().nonnegative() }),
);
export type CategoryCount = z.infer<typeof CategoriesSchema>[number];

/** The query that `GET /api/products` accepts. Empty values are not sent. */
export interface ProductListParams {
  q?: string;
  category?: string;
  sort?: string;
  page?: number;
  pageSize?: number;
}

/** The server answered with an error status. */
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, url: string) {
    super(`Request to ${url} failed with status ${status}`);
    this.name = 'ApiError';
    this.status = status;
  }
}

/** The server answered 2xx but the body does not match the schema (catalog spec, Data access). */
export class InvalidResponseError extends Error {
  readonly issues: z.core.$ZodIssue[];

  constructor(url: string, issues: z.core.$ZodIssue[]) {
    super(`Response from ${url} does not match the expected schema`);
    this.name = 'InvalidResponseError';
    this.issues = issues;
  }
}

/** Where schema violations are reported. Sentry arrives in Step 17; the shell tags the error. */
function reportInvalidResponse(error: InvalidResponseError): void {
  console.error('[catalog] invalid API response', error.message, error.issues);
}

async function getJson<T>(url: string, schema: z.ZodType<T>, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new ApiError(response.status, url);
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    // A 2xx answer that is not JSON (an HTML page from a proxy) breaks the contract like any other.
    const error = new InvalidResponseError(url, []);
    reportInvalidResponse(error);
    throw error;
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const error = new InvalidResponseError(url, parsed.error.issues);
    reportInvalidResponse(error);
    throw error;
  }
  return parsed.data;
}

export function buildProductsUrl(params: ProductListParams = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `/api/products?${query}` : '/api/products';
}

export function fetchProducts(
  params: ProductListParams = {},
  signal?: AbortSignal,
): Promise<ProductPage> {
  return getJson(buildProductsUrl(params), ProductPageSchema, signal);
}

export function fetchProduct(id: string, signal?: AbortSignal): Promise<Product> {
  return getJson(`/api/products/${encodeURIComponent(id)}`, ProductSchema, signal);
}

export function fetchCategories(signal?: AbortSignal): Promise<CategoryCount[]> {
  return getJson('/api/categories', CategoriesSchema, signal);
}
