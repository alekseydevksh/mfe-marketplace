import { Price } from '@mp/ui';
import { Link, useParams } from 'react-router';

import styles from './CheckoutPage.module.css';
import { readLastOrder } from './last-order';

/** Shows the order id from the URL and the total when this tab still knows it (cart spec, Confirmation). */
export function ConfirmationPage() {
  const { orderId = '' } = useParams();
  const order = readLastOrder(orderId);

  return (
    <section className={styles.root} aria-labelledby="confirmation-heading">
      <h1 id="confirmation-heading" className={styles.heading}>
        Thank you for your order
      </h1>
      <p>
        Order number: <strong>{orderId}</strong>
      </p>
      {order ? (
        <p>
          Total paid: <Price cents={order.totalCents} />
        </p>
      ) : (
        <p>The order details are no longer available in this tab, but your order was placed.</p>
      )}
      <p>
        <Link to="/catalog">Continue shopping</Link>
      </p>
    </section>
  );
}
