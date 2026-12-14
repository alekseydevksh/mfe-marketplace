import { on } from '@mp/contracts';
import { ToastView } from '@mp/ui';
import { useCallback, useEffect, useRef, useState } from 'react';

import styles from './ToastHost.module.css';

/** Toasts disappear on their own after this time (shell spec, Toast host). */
export const TOAST_DURATION_MS = 4000;

interface ToastItem {
  id: number;
  kind: 'info' | 'success' | 'error';
  message: string;
}

/**
 * Listens to the `ui:toast` event and renders each toast in a polite live region.
 * Hover pause and the stack limit of 3 are added in Step 15.
 */
export function ToastHost() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer !== undefined) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  useEffect(() => {
    const activeTimers = timers.current;
    const unsubscribe = on('ui:toast', ({ kind, message }) => {
      const id = nextId.current++;
      setToasts((current) => [...current, { id, kind, message }]);
      activeTimers.set(
        id,
        setTimeout(() => {
          dismiss(id);
        }, TOAST_DURATION_MS),
      );
    });
    return () => {
      unsubscribe();
      activeTimers.forEach(clearTimeout);
      activeTimers.clear();
    };
  }, [dismiss]);

  return (
    <div className={styles.host} aria-live="polite" aria-relevant="additions">
      {toasts.map((toast) => (
        <ToastView
          key={toast.id}
          kind={toast.kind}
          message={toast.message}
          onDismiss={() => {
            dismiss(toast.id);
          }}
        />
      ))}
    </div>
  );
}
