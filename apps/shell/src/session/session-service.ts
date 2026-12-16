import { emit, on, type SessionUser, SessionUserSchema } from '@mp/contracts';

/** `sessionStorage` key of the demo session (design 3.8). The session ends with the tab. */
export const SESSION_STORAGE_KEY = 'mp:session:v1';

/** The only user of the demo: "signing in" is a stub, there is no authentication (project non-goals). */
export const DEMO_USER: SessionUser = { id: 'demo-user', name: 'Demo Shopper' };

/**
 * `window.sessionStorage`, or `undefined` when the browser blocks it (reading the property
 * throws a SecurityError with site data blocked, or in some sandboxed iframes).
 */
function defaultStorage(): Storage | undefined {
  try {
    return window.sessionStorage;
  } catch {
    return undefined;
  }
}

/** The stored user, or `null` when nothing valid is stored. Never throws. */
function readStoredUser(storage: Storage | undefined): SessionUser | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(SESSION_STORAGE_KEY);
    if (raw === null) return null;
    const parsed = SessionUserSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function writeStoredUser(storage: Storage | undefined, user: SessionUser | null): void {
  if (!storage) return;
  try {
    if (user) storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(user));
    else storage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Storage can be full or blocked. The session then lives in memory only.
  }
}

export interface SessionServiceOptions {
  /** Defaults to `window.sessionStorage`. Without any storage the session lives in memory only. */
  storage?: Storage;
}

// Kept on `window`, not in module state: a hot reload can evaluate this module again, and the
// old listeners must still be removed.
const ACTIVE_KEY = Symbol.for('mp.session.dispose');
type WithActive = Window & { [ACTIVE_KEY]?: () => void };

/**
 * The shell owns the session (shell spec, Session stub; design 3.7). It keeps the user in memory
 * and in `sessionStorage`, and tells everyone else through events:
 *
 * - at start it emits `session:changed` with the stored user (or `null`);
 * - `session:login-request` signs in the demo user, `session:logout-request` signs out;
 * - `session:snapshot-request` re-emits the current state, so a remote that loads later (the
 *   header, the cart page) is not left without it.
 *
 * Calling it again first removes the listeners of the previous call, so a hot reload or a second
 * start never stacks handlers. Returns a function that removes the listeners.
 */
export function initSession(options: SessionServiceOptions = {}): () => void {
  (window as WithActive)[ACTIVE_KEY]?.();
  const storage = options.storage ?? defaultStorage();
  let user = readStoredUser(storage);

  const publish = (): void => {
    emit('session:changed', { user });
  };
  const set = (next: SessionUser | null): void => {
    // Nothing changed (a double click on Sign in): no write and no event.
    if (user?.id === next?.id) return;
    user = next;
    writeStoredUser(storage, user);
    publish();
  };

  const stops = [
    on('session:login-request', () => {
      set(DEMO_USER);
    }),
    on('session:logout-request', () => {
      set(null);
    }),
    on('session:snapshot-request', publish),
  ];
  publish();

  const dispose = (): void => {
    for (const stop of stops) stop();
    if ((window as WithActive)[ACTIVE_KEY] === dispose) delete (window as WithActive)[ACTIVE_KEY];
  };
  (window as WithActive)[ACTIVE_KEY] = dispose;
  return dispose;
}
