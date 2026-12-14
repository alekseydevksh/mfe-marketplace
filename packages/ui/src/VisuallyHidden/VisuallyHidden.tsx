import type { HTMLAttributes } from 'react';

import { cx } from '../cx';
import styles from './VisuallyHidden.module.css';

/** Content that is read by screen readers but not shown. */
export function VisuallyHidden({ className, ...rest }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={cx(styles.root, className)} {...rest} />;
}
