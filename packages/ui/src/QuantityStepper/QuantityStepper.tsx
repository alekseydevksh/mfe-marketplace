import type { KeyboardEvent } from 'react';

import { cx } from '../cx';
import styles from './QuantityStepper.module.css';

export const MIN_QUANTITY = 1;
export const MAX_QUANTITY = 10;

export interface QuantityStepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  /** Accessible name, for example "Quantity of Trail Backpack". */
  label?: string;
  className?: string;
}

/**
 * Quantity control with the ARIA spinbutton pattern: focus the value, then use
 * Arrow Up/Down, Home and End. The buttons work for pointer users. Values stay within
 * `min`..`max` (1 to 10 by default).
 */
export function QuantityStepper({
  value,
  onChange,
  min = MIN_QUANTITY,
  max = MAX_QUANTITY,
  label = 'Quantity',
  className,
}: QuantityStepperProps) {
  // An out-of-range value from the parent is shown clamped, so the ARIA values stay valid.
  const current = Math.min(Math.max(value, min), max);
  const set = (next: number) => {
    const clamped = Math.min(Math.max(next, min), max);
    if (clamped !== current) onChange(clamped);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLSpanElement>) => {
    const handlers: Record<string, () => void> = {
      ArrowUp: () => set(current + 1),
      ArrowDown: () => set(current - 1),
      Home: () => set(min),
      End: () => set(max),
    };
    const handler = handlers[event.key];
    if (handler) {
      event.preventDefault();
      handler();
    }
  };

  return (
    <span className={cx(styles.root, className)}>
      <button
        type="button"
        className={styles.button}
        aria-label="Decrease quantity"
        tabIndex={-1}
        disabled={current <= min}
        onClick={() => set(current - 1)}
      >
        −
      </button>
      <span
        role="spinbutton"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={current}
        className={styles.value}
        onKeyDown={onKeyDown}
      >
        {current}
      </span>
      <button
        type="button"
        className={styles.button}
        aria-label="Increase quantity"
        tabIndex={-1}
        disabled={current >= max}
        onClick={() => set(current + 1)}
      >
        +
      </button>
    </span>
  );
}
