import { cx } from '../cx';
import styles from './Rating.module.css';

export interface RatingProps {
  /** Value from 0 to `max`; values outside the range are clamped. */
  value: number;
  max?: number;
  className?: string;
}

export function Rating({ value, max = 5, className }: RatingProps) {
  // Defensive: a bad value or max must not crash the render of a whole remote.
  const safeMax = Number.isFinite(max) ? Math.max(1, Math.floor(max)) : 5;
  const safeValue = Number.isFinite(value) ? value : 0;
  const clamped = Math.min(Math.max(safeValue, 0), safeMax);
  const stars = '★'.repeat(safeMax);
  return (
    <span
      role="img"
      aria-label={`Rated ${clamped.toFixed(1)} out of ${String(safeMax)}`}
      className={cx(styles.root, className)}
    >
      <span className={styles.stars} aria-hidden="true">
        {stars}
        <span className={styles.filled} style={{ width: `${String((clamped / safeMax) * 100)}%` }}>
          {stars}
        </span>
      </span>
      <span aria-hidden="true">{clamped.toFixed(1)}</span>
    </span>
  );
}
