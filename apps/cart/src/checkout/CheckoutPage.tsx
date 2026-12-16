import { emit } from '@mp/contracts';
import { Button, Card, Price } from '@mp/ui';
import { type ChangeEvent, type SyntheticEvent, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';

import {
  type CheckoutField,
  CheckoutFormSchema,
  type FieldErrors,
  fieldErrorsFrom,
  OrderValidationError,
  submitOrder,
} from '../api/orders';
import { useCart } from '../page/use-cart';
import { type CartStore, cartStore } from '../store/cart-store';
import styles from './CheckoutPage.module.css';
import { saveLastOrder } from './last-order';
import { useSessionName } from './use-session-name';

type Status = 'idle' | 'pending' | 'failed';

const FIELDS: { name: CheckoutField; label: string; type: string; autoComplete: string }[] = [
  { name: 'name', label: 'Full name', type: 'text', autoComplete: 'name' },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  { name: 'address', label: 'Shipping address', type: 'text', autoComplete: 'street-address' },
];

export function CheckoutPage({ store = cartStore }: { store?: CartStore }) {
  const { items, totals, clear } = useCart(store);
  const navigate = useNavigate();
  const [typed, setTyped] = useState({ name: '', email: '', address: '' });
  // Once the shopper edits the name, the session name no longer applies.
  const [nameEdited, setNameEdited] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<Status>('idle');
  const formRef = useRef<HTMLFormElement>(null);
  const sessionName = useSessionName();
  // The first name from the session pre-fills the field and stays: a later Sign out or another
  // sign-in does not change a form the shopper may already have read. What was typed is never replaced.
  const [prefill, setPrefill] = useState<string | undefined>(undefined);
  if (prefill === undefined && sessionName !== undefined) {
    setPrefill(sessionName);
    setErrors(({ name: _name, ...rest }) => rest);
  }
  const values = { ...typed, name: nameEdited || prefill === undefined ? typed.name : prefill };
  // Set before the cart is cleared, so the "empty cart" redirect below never races the
  // navigation to the confirmation page.
  const ordered = useRef(false);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    if (items.length === 0 && !ordered.current) void navigate('/cart', { replace: true });
  }, [items.length, navigate]);

  // Leaving the page while an order is pending cancels the request: no cart clear, toast or redirect.
  useEffect(
    () => () => {
      request.current?.abort();
    },
    [],
  );

  function focusFirstInvalid(found: FieldErrors): void {
    const first = FIELDS.find((field) => found[field.name] !== undefined);
    if (first) formRef.current?.querySelector<HTMLInputElement>(`[name="${first.name}"]`)?.focus();
  }

  async function send(form: typeof values): Promise<void> {
    setStatus('pending');
    const controller = new AbortController();
    request.current = controller;
    try {
      const order = await submitOrder(
        {
          ...form,
          items: items.map(({ productId, quantity, unitPriceCents }) => ({
            productId,
            quantity,
            unitPriceCents,
          })),
        },
        controller.signal,
      );
      ordered.current = true;
      saveLastOrder(order);
      clear();
      emit('ui:toast', { kind: 'success', message: `Order ${order.orderId} placed. Thank you!` });
      void navigate(`/cart/confirmation/${encodeURIComponent(order.orderId)}`, { replace: true });
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error instanceof OrderValidationError) {
        setErrors(error.fieldErrors);
        setStatus('idle');
        focusFirstInvalid(error.fieldErrors);
        return;
      }
      // The cart is kept, so the user can retry as is.
      setStatus('failed');
    }
  }

  /** Validates the form, then sends it. Submit and Retry both go through here. */
  function attempt(): void {
    if (status === 'pending') return;
    const parsed = CheckoutFormSchema.safeParse(values);
    if (!parsed.success) {
      const found = fieldErrorsFrom(parsed.error);
      setErrors(found);
      setStatus('idle');
      focusFirstInvalid(found);
      return;
    }
    setErrors({});
    void send(parsed.data);
  }

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>): void {
    event.preventDefault();
    attempt();
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>): void {
    const { name, value } = event.target;
    if (name === 'name') setNameEdited(true);
    setTyped((current) => ({ ...current, [name]: value }));
  }

  const pending = status === 'pending';

  return (
    <section className={styles.root} aria-labelledby="checkout-heading">
      <h1 id="checkout-heading" className={styles.heading}>
        Checkout
      </h1>
      <div className={styles.layout}>
        <form ref={formRef} className={styles.form} onSubmit={handleSubmit} noValidate>
          {FIELDS.map((field) => {
            const error = errors[field.name];
            const errorId = `checkout-${field.name}-error`;
            return (
              <div key={field.name} className={styles.field}>
                <label htmlFor={`checkout-${field.name}`}>{field.label}</label>
                <input
                  id={`checkout-${field.name}`}
                  name={field.name}
                  type={field.type}
                  autoComplete={field.autoComplete}
                  value={values[field.name]}
                  onChange={handleChange}
                  disabled={pending}
                  aria-invalid={error !== undefined}
                  aria-describedby={error ? errorId : undefined}
                  className={styles.input}
                />
                {error ? (
                  <p id={errorId} role="alert" className={styles.error}>
                    {error}
                  </p>
                ) : null}
              </div>
            );
          })}

          {status === 'failed' ? (
            <div role="alert" className={styles.failure}>
              <p>We could not place your order. Your cart is unchanged.</p>
              <Button variant="secondary" size="small" onClick={attempt}>
                Retry
              </Button>
            </div>
          ) : null}

          <div className={styles.actions}>
            <Button type="submit" loading={pending}>
              {pending ? 'Placing order…' : 'Place order'}
            </Button>
            <Link to="/cart">Back to cart</Link>
          </div>
        </form>

        <Card as="section" className={styles.summary} aria-labelledby="checkout-summary-heading">
          <h2 id="checkout-summary-heading" className={styles.summaryHeading}>
            Your order
          </h2>
          <ul className={styles.items}>
            {items.map((item) => (
              <li key={item.productId}>
                {item.quantity} × {item.title}
              </li>
            ))}
          </ul>
          <p className={styles.total}>
            Total: <Price cents={totals.totalCents} />
          </p>
        </Card>
      </div>
    </section>
  );
}
