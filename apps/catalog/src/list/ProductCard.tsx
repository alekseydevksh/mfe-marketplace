import type { Product } from '@mp/contracts';
import { Badge, Card, Price, Rating } from '@mp/ui';

import styles from './ProductCard.module.css';

/** One product in the grid. "Add to cart" arrives in Step 11. */
export function ProductCard({ product }: { product: Product }) {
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
      <h2 className={styles.title}>{product.title}</h2>
      <Rating value={product.rating} />
      <Price className={styles.price} cents={product.priceCents} />
    </Card>
  );
}
