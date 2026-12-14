import type { HTMLAttributes } from 'react';

import { cx } from '../cx';
import styles from './Container.module.css';

export function Container({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx(styles.root, className)} {...rest} />;
}
