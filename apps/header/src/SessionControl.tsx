import { emit, type SessionUser } from '@mp/contracts';
import { useEvent } from '@mp/contracts/react';
import { Button } from '@mp/ui';
import { useEffect, useState } from 'react';

import styles from './Header.module.css';

/** The signed-in user, driven only by `session:changed` events (header spec, Session control). */
export function useSessionUser(): SessionUser | null {
  const [user, setUser] = useState<SessionUser | null>(null);
  useEvent('session:changed', (payload) => setUser(payload.user));
  // The listener is registered by `useEvent` before this effect runs, so the reply is not missed.
  // The header can load after the shell started, so it asks for the current state.
  useEffect(() => {
    emit('session:snapshot-request', {});
  }, []);
  return user;
}

/** "Sign in", or the user name with "Sign out". The shell owns the session; this only asks. */
export function SessionControl() {
  const user = useSessionUser();

  if (!user) {
    return (
      <Button
        variant="secondary"
        size="small"
        onClick={() => {
          emit('session:login-request', {});
        }}
      >
        Sign in
      </Button>
    );
  }

  return (
    <div className={styles.session}>
      <span className={styles.userName}>{user.name}</span>
      <Button
        variant="ghost"
        size="small"
        onClick={() => {
          emit('session:logout-request', {});
        }}
      >
        Sign out
      </Button>
    </div>
  );
}
