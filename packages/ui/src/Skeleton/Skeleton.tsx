import type { CSSProperties } from 'react';

import { cx } from '../cx';
import styles from './Skeleton.module.css';

export interface SkeletonProps {
  width?: CSSProperties['width'];
  height?: CSSProperties['height'];
  className?: string;
}

/** Placeholder block shown while content loads. Hidden from assistive technology. */
export function Skeleton({ width = '100%', height = '1rem', className }: SkeletonProps) {
  return (
    <span className={cx(styles.root, className)} style={{ width, height }} aria-hidden="true" />
  );
}
