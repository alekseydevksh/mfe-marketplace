import type { Product } from '@mp/contracts';
import { Badge, Button, Card, Price, Rating } from '@mp/ui';
import { Link, useLocation } from 'react-router';

import { addToCart } from '../cart-events/add-to-cart';
import styles from './ProductCard.module.css';

/** One product in the grid. The link keeps the list's search params so "Back to results" can restore them. */
export function ProductCard({ product }: { product: Product }) {
  const { search } = useLocation();
  const outOfStock = product.stock === 0;
  return (
    <Card as="article" className={styles.card}>
      <img
        className={styles.image}
        src={product.imageUrl}
        alt=""
        width={400}
        height={300}
        loading="lazy"
      />
      <Badge className={styles.badge}>{product.category}</Badge>
      <h2 className={styles.title}>
        <Link className={styles.link} to={{ pathname: encodeURIComponent(product.id), search }}>
          {product.title}
        </Link>
      </h2>
      <Rating value={product.rating} />
      <Price className={styles.price} cents={product.priceCents} />
      <Button
        size="small"
        disabled={outOfStock}
        aria-label={outOfStock ? `${product.title}: out of stock` : `Add ${product.title} to cart`}
        onClick={() => addToCart(product, 1)}
      >
        {outOfStock ? 'Out of stock' : 'Add to cart'}
      </Button>
    </Card>
  );
}
