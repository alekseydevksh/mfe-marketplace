import { emit, on, type SessionUser } from '@mp/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DEMO_USER, initSession, SESSION_STORAGE_KEY } from './session-service';

let stops: (() => void)[] = [];
let changes: (SessionUser | null)[];

beforeEach(() => {
  window.sessionStorage.clear();
  changes = [];
  stops = [
    on('session:changed', (payload) => {
      changes.push(payload.user);
    }),
  ];
});

afterEach(() => {
  for (const stop of stops) stop();
  vi.restoreAllMocks();
});

function start(): void {
  stops.push(initSession());
}

describe('Session stub (shell)', () => {
  it('Start without a user: emits session:changed with null', () => {
    start();
    expect(changes).toEqual([null]);
  });

  it('Login request: signs in the demo user and emits session:changed', () => {
    start();
    emit('session:login-request', {});
    expect(changes).toEqual([null, DEMO_USER]);
    expect(JSON.parse(window.sessionStorage.getItem(SESSION_STORAGE_KEY) ?? 'null')).toEqual(
      DEMO_USER,
    );
  });

  it('Logout request: signs out, emits null and clears the stored user', () => {
    start();
    emit('session:login-request', {});
    emit('session:logout-request', {});
    expect(changes).toEqual([null, DEMO_USER, null]);
    expect(window.sessionStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
  });

  it('Reload keeps the session: the stored user is emitted at start', () => {
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(DEMO_USER));
    start();
    expect(changes).toEqual([DEMO_USER]);
  });

  it('Late listener: a snapshot request re-emits the current state', () => {
    start();
    emit('session:login-request', {});
    changes.length = 0;
    emit('session:snapshot-request', {});
    expect(changes).toEqual([DEMO_USER]);
  });

  it('Damaged storage: an invalid stored value is ignored', () => {
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, '{"id":"","name":1}');
    start();
    expect(changes).toEqual([null]);
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, 'not json');
    stops.push(initSession());
    expect(changes.at(-1)).toBeNull();
  });

  it('Dispose: removes the listeners', () => {
    const dispose = initSession();
    dispose();
    changes.length = 0;
    emit('session:login-request', {});
    expect(changes).toEqual([]);
  });

  it('Blocked storage: the session lives in memory and the shell does not crash', () => {
    vi.spyOn(window, 'sessionStorage', 'get').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });

    expect(() => {
      start();
    }).not.toThrow();
    emit('session:login-request', {});
    emit('session:snapshot-request', {});

    expect(changes).toEqual([null, DEMO_USER, DEMO_USER]);
  });

  it('Started twice: one login request still emits one session:changed', () => {
    start();
    start();
    changes.length = 0;

    emit('session:login-request', {});

    expect(changes).toEqual([DEMO_USER]);
  });

  it('Double login: the second request changes nothing and emits nothing', () => {
    start();
    emit('session:login-request', {});
    changes.length = 0;

    emit('session:login-request', {});

    expect(changes).toEqual([]);
  });
});
