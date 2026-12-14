import type { HTMLAttributes } from 'react';

import { cx } from '../cx';
import styles from './Card.module.css';

export interface CardProps extends HTMLAttributes<HTMLElement> {
  /** Element to render. Use `article` for a product card, `li` inside a list. */
  as?: 'div' | 'article' | 'section' | 'li';
}

export function Card({ as: Tag = 'div', className, ...rest }: CardProps) {
  return <Tag className={cx(styles.root, className)} {...rest} />;
}
