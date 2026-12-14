import { Button, Card, Price, QuantityStepper, VisuallyHidden } from '@mp/ui';
import { Link, useNavigate } from 'react-router';

import { type CartStore, cartStore } from '../store/cart-store';
import styles from './CartPage.module.css';
import { useCart } from './use-cart';

export const CHECKOUT_PATH = '/cart/checkout';

export function CartPage({ store = cartStore }: { store?: CartStore }) {
  const { items, totals, setQuantity, remove, clear } = useCart(store);
  const navigate = useNavigate();

  if (items.length === 0) {
    return (
      <section className={styles.root} aria-labelledby="cart-heading">
        <h1 id="cart-heading" className={styles.heading}>
          Your cart
        </h1>
        <p>Your cart is empty.</p>
        <p>
          <Link to="/catalog">Browse the catalog</Link>
        </p>
      </section>
    );
  }

  return (
    <section className={styles.root} aria-labelledby="cart-heading">
      <h1 id="cart-heading" className={styles.heading}>
        Your cart
      </h1>
      <div className={styles.layout}>
        <ul className={styles.lines} aria-label="Cart items">
          {items.map((item) => (
            <Card as="li" key={item.productId} className={styles.line}>
              <img className={styles.image} src={item.imageUrl} alt="" width={96} height={72} />
              <div className={styles.details}>
                <Link to={`/catalog/${item.productId}`} className={styles.title}>
                  {item.title}
                </Link>
                <span className={styles.unit}>
                  <Price cents={item.unitPriceCents} /> each
                </span>
              </div>
              <QuantityStepper
                value={item.quantity}
                label={`Quantity of ${item.title}`}
                onChange={(quantity) => {
                  setQuantity(item.productId, quantity);
                }}
              />
              <span className={styles.lineTotal}>
                <VisuallyHidden>Line total for {item.title}: </VisuallyHidden>
                <Price cents={item.unitPriceCents * item.quantity} />
              </span>
              <Button
                variant="ghost"
                size="small"
                aria-label={`Remove ${item.title}`}
                onClick={() => {
                  remove(item.productId);
                }}
              >
                Remove
              </Button>
            </Card>
          ))}
        </ul>

        <Card as="section" className={styles.summary} aria-labelledby="summary-heading">
          <h2 id="summary-heading" className={styles.summaryHeading}>
            Order summary
          </h2>
          <dl className={styles.rows}>
            <div className={styles.row}>
              <dt>Subtotal</dt>
              <dd>
                <Price cents={totals.subtotalCents} />
              </dd>
            </div>
            <div className={styles.row}>
              <dt>Shipping</dt>
              <dd>
                {totals.shippingCents === 0 ? 'Free' : <Price cents={totals.shippingCents} />}
              </dd>
            </div>
            <div className={`${styles.row} ${styles.total}`}>
              <dt>Total</dt>
              <dd>
                <Price cents={totals.totalCents} />
              </dd>
            </div>
          </dl>
          {totals.freeShippingRemainingCents > 0 ? (
            <p className={styles.hint} role="status">
              Add <Price cents={totals.freeShippingRemainingCents} /> more for free shipping.
            </p>
          ) : (
            <p className={styles.hint} role="status">
              Your order ships free.
            </p>
          )}
          <Button
            onClick={() => {
              void navigate(CHECKOUT_PATH);
            }}
          >
            Checkout
          </Button>
          <Button variant="secondary" onClick={clear}>
            Clear cart
          </Button>
        </Card>
      </div>
    </section>
  );
}
