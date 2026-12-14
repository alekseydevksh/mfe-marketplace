import { on } from '@mp/contracts';
import { ToastView } from '@mp/ui';
import { useCallback, useEffect, useRef, useState } from 'react';

import styles from './ToastHost.module.css';

/** Toasts disappear on their own after this time (shell spec, Toast host). */
export const TOAST_DURATION_MS = 4000;

/** At most this many toasts are shown at once; the oldest is dropped first. */
export const MAX_TOASTS = 3;

interface ToastItem {
  id: number;
  kind: 'info' | 'success' | 'error';
  message: string;
}

/**
 * One toast with its own dismiss timer. Hover or focus pauses it; it resumes with the remaining
 * time only when the toast is neither hovered nor focused.
 */
function TimedToast({ toast, onDismiss }: { toast: ToastItem; onDismiss: (id: number) => void }) {
  const remaining = useRef(TOAST_DURATION_MS);
  const startedAt = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hovered = useRef(false);
  const focused = useRef(false);

  const start = useCallback(() => {
    if (timer.current !== undefined) return;
    startedAt.current = Date.now();
    timer.current = setTimeout(() => {
      onDismiss(toast.id);
    }, remaining.current);
  }, [onDismiss, toast.id]);

  const stop = useCallback(() => {
    if (timer.current === undefined) return;
    clearTimeout(timer.current);
    timer.current = undefined;
    remaining.current = Math.max(0, remaining.current - (Date.now() - startedAt.current));
  }, []);

  const update = useCallback(() => {
    if (hovered.current || focused.current) stop();
    else start();
  }, [start, stop]);

  useEffect(() => {
    start();
    return () => {
      clearTimeout(timer.current);
      timer.current = undefined;
    };
  }, [start]);

  return (
    <ToastView
      kind={toast.kind}
      message={toast.message}
      onMouseEnter={() => {
        hovered.current = true;
        update();
      }}
      onMouseLeave={() => {
        hovered.current = false;
        update();
      }}
      onFocus={() => {
        focused.current = true;
        update();
      }}
      onBlur={() => {
        focused.current = false;
        update();
      }}
      onDismiss={() => {
        onDismiss(toast.id);
      }}
    />
  );
}

/** Listens to the `ui:toast` event and renders each toast in a polite live region (shell spec, Toast host). */
export function ToastHost() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  useEffect(
    () =>
      on('ui:toast', ({ kind, message }) => {
        const id = nextId.current++;
        setToasts((current) => [...current, { id, kind, message }].slice(-MAX_TOASTS));
      }),
    [],
  );

  return (
    <div className={styles.host} aria-live="polite" aria-relevant="additions">
      {toasts.map((toast) => (
        <TimedToast key={toast.id} toast={toast} onDismiss={dismiss} />
      ))}
    </div>
  );
}
