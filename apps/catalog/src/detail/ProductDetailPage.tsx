import type { Product } from '@mp/contracts';
import { Badge, Button, Container, Price, QuantityStepper, Rating, Skeleton } from '@mp/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';

import { ApiError } from '../api/client';
import { addToCart } from '../cart-events/add-to-cart';
import styles from './ProductDetailPage.module.css';
import { productQuery } from './queries';

const MAX_PER_ADD = 10;

/** `/catalog/:productId` (catalog spec, Product detail). */
export function ProductDetailPage() {
  const { productId = '' } = useParams();
  // The list put its search params on the link, so Back restores the same results.
  const { search } = useLocation();
  const backTo = { pathname: '..', search };
  const product = useQuery(productQuery(productId));

  if (product.isError) {
    const notFound = product.error instanceof ApiError && product.error.status === 404;
    return (
      <Container className={styles.root}>
        <div role={notFound ? undefined : 'alert'} className={styles.message}>
          <h1 className={styles.heading}>
            {notFound ? 'Product not found' : 'Could not load this product'}
          </h1>
          {notFound ? <p>There is no product with the id “{productId}”.</p> : null}
          {notFound ? null : (
            <Button variant="secondary" onClick={() => void product.refetch()}>
              Retry
            </Button>
          )}
          <Link to={backTo} relative="route">
            Back to results
          </Link>
        </div>
      </Container>
    );
  }

  if (!product.data) {
    return (
      <Container className={styles.root}>
        <div aria-hidden="true" className={styles.layout}>
          <Skeleton height="18rem" />
          <div className={styles.info}>
            <Skeleton width="60%" />
            <Skeleton width="90%" />
            <Skeleton width="30%" />
          </div>
        </div>
        <p role="status">Loading product…</p>
      </Container>
    );
  }

  return <ProductView key={product.data.id} item={product.data} backTo={backTo} />;
}

function ProductView({
  item,
  backTo,
}: {
  item: Product;
  backTo: { pathname: string; search: string };
}) {
  const [quantity, setQuantity] = useState(1);
  const outOfStock = item.stock === 0;
  const max = Math.min(MAX_PER_ADD, Math.max(item.stock, 1));
  const stockMessage = outOfStock
    ? 'Out of stock'
    : item.stock <= 5
      ? `Only ${String(item.stock)} left in stock`
      : 'In stock';

  return (
    <Container className={styles.root}>
      <Link to={backTo} relative="route" className={styles.back}>
        Back to results
      </Link>
      <article className={styles.layout}>
        <img className={styles.image} src={item.imageUrl} alt="" width={640} height={480} />
        <div className={styles.info}>
          <Badge>{item.category}</Badge>
          <h1 className={styles.heading}>{item.title}</h1>
          <Rating value={item.rating} />
          <Price className={styles.price} cents={item.priceCents} />
          <p className={styles.description}>{item.description}</p>
          <p className={outOfStock ? styles.outOfStock : styles.stock}>{stockMessage}</p>
          <div className={styles.actions}>
            {outOfStock ? null : (
              <QuantityStepper
                value={quantity}
                onChange={setQuantity}
                max={max}
                label={`Quantity of ${item.title}`}
              />
            )}
            <Button disabled={outOfStock} onClick={() => addToCart(item, Math.min(quantity, max))}>
              Add to cart
            </Button>
          </div>
        </div>
      </article>
    </Container>
  );
}
