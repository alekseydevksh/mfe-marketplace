import { emit } from '@mp/contracts';
import { useEvent } from '@mp/contracts/react';
import { useEffect, useState } from 'react';

/**
 * The name of the signed-in user, or `undefined`. Driven only by `session:changed` events
 * (cart spec, Checkout). The cart page loads after the shell started, so it asks for the
 * current state on mount.
 */
export function useSessionName(): string | undefined {
  const [name, setName] = useState<string | undefined>(undefined);
  useEvent('session:changed', (payload) => setName(payload.user?.name));
  useEffect(() => {
    emit('session:snapshot-request', {});
  }, []);
  return name;
}
