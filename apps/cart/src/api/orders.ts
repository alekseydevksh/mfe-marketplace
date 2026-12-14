import { z } from 'zod';

/** The checkout form (cart spec, Checkout). Trimmed, so whitespace-only values are empty. */
export const CheckoutFormSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name.').max(100, 'Use at most 100 characters.'),
  email: z
    .string()
    .trim()
    .min(1, 'Enter your email.')
    .pipe(z.email('Enter a valid email address.')),
  address: z
    .string()
    .trim()
    .min(5, 'Enter your full address.')
    .max(300, 'Use at most 300 characters.'),
});
export type CheckoutForm = z.infer<typeof CheckoutFormSchema>;
export type CheckoutField = keyof CheckoutForm;
export type FieldErrors = Partial<Record<CheckoutField, string>>;

/** Body of `POST /api/orders`: the form and the lines (ids, quantities, unit prices in cents). */
export const OrderRequestSchema = CheckoutFormSchema.extend({
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().min(1).max(10),
        unitPriceCents: z.number().int().nonnegative(),
      }),
    )
    .min(1, 'The order has no items.'),
});
export type OrderRequest = z.infer<typeof OrderRequestSchema>;

/** `201` body of `POST /api/orders`. */
export const OrderCreatedSchema = z.object({
  orderId: z.string().min(1),
  totalCents: z.number().int().nonnegative(),
});
export type OrderCreated = z.infer<typeof OrderCreatedSchema>;

/** First error message per field, from a failed Zod parse. */
export function fieldErrorsFrom(error: z.ZodError): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (
      (field === 'name' || field === 'email' || field === 'address') &&
      errors[field] === undefined
    ) {
      errors[field] = issue.message;
    }
  }
  return errors;
}

/** The server answered with an error status other than a field validation failure. */
export class OrderRequestError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`Order request failed with status ${String(status)}`);
    this.name = 'OrderRequestError';
    this.status = status;
  }
}

/** The server rejected fields (`422`). */
export class OrderValidationError extends Error {
  readonly fieldErrors: FieldErrors;

  constructor(fieldErrors: FieldErrors) {
    super('The server rejected the order fields');
    this.name = 'OrderValidationError';
    this.fieldErrors = fieldErrors;
  }
}

/** Sends the order. Resolves on `201`; rejects with `OrderValidationError` or `OrderRequestError`. */
export async function submitOrder(
  order: OrderRequest,
  signal?: AbortSignal,
): Promise<OrderCreated> {
  const response = await fetch('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(order),
    signal,
  });
  if (response.status === 422) {
    const body = (await response.json().catch(() => ({}))) as { errors?: Record<string, unknown> };
    const errors: FieldErrors = {};
    for (const field of ['name', 'email', 'address'] as const) {
      const message = body.errors?.[field];
      if (typeof message === 'string') errors[field] = message;
    }
    // Errors on other keys (for example `items`) cannot be shown on a field: treat as a failure.
    if (Object.keys(errors).length === 0) throw new OrderRequestError(422);
    throw new OrderValidationError(errors);
  }
  if (!response.ok) throw new OrderRequestError(response.status);
  const parsed = OrderCreatedSchema.safeParse(await response.json());
  // A 2xx with a body we cannot read is a failure of the order, not a success.
  if (!parsed.success) throw new OrderRequestError(response.status);
  return parsed.data;
}
