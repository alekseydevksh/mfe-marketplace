import { cx } from '../cx';
import { VisuallyHidden } from '../VisuallyHidden/VisuallyHidden';
import styles from './Spinner.module.css';

export interface SpinnerProps {
  /** Accessible text announced to screen readers. */
  label?: string;
  /**
   * Purely visual: no `role="status"` and no text. Use it inside a control that already
   * carries the state (for example a loading `Button` with `aria-busy`).
   */
  decorative?: boolean;
  className?: string;
}

export function Spinner({ label = 'Loading', decorative = false, className }: SpinnerProps) {
  if (decorative) {
    return <span className={cx(styles.root, className)} aria-hidden="true" />;
  }
  return (
    <span role="status" className={className}>
      <span className={styles.root} aria-hidden="true" />
      <VisuallyHidden>{label}</VisuallyHidden>
    </span>
  );
}
