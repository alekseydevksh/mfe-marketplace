import { useEffect, useRef } from 'react';

import { on } from './events';
import type { EventName, EventPayload } from './registry';

/**
 * Subscribes to an event for the lifetime of the component. The latest `handler` is
 * always used, so it does not need to be memoized.
 */
export function useEvent<N extends EventName>(
  name: N,
  handler: (payload: EventPayload<N>) => void,
): void {
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  });

  useEffect(() => on(name, (payload) => handlerRef.current(payload)), [name]);
}
