import type { ButtonHTMLAttributes } from 'react';

import { cx } from '../cx';
import { VisuallyHidden } from '../VisuallyHidden/VisuallyHidden';
import styles from './ToastView.module.css';

export type ToastKind = 'info' | 'success' | 'error';

const KIND_LABEL: Record<ToastKind, string> = {
  info: 'Information',
  success: 'Success',
  error: 'Error',
};

export interface ToastViewProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> {
  kind: ToastKind;
  message: string;
  /** Called when the toast is clicked or activated with the keyboard. */
  onDismiss?: () => void;
}

/**
 * One toast. Presentation only: the shell owns the `aria-live="polite"` region, the timers,
 * pause on hover (use `onMouseEnter` and `onMouseLeave`) and the stacking limit.
 */
export function ToastView({ kind, message, onDismiss, className, ...rest }: ToastViewProps) {
  return (
    <button
      {...rest}
      type="button"
      className={cx(styles.root, styles[kind], className)}
      onClick={onDismiss}
    >
      <VisuallyHidden>{KIND_LABEL[kind]}: </VisuallyHidden>
      <span>{message}</span>
      <VisuallyHidden> (click to dismiss)</VisuallyHidden>
    </button>
  );
}
