import { delay } from 'msw';

export type MockMode = 'normal' | 'slow' | 'error';

export const MOCK_STORAGE_KEY = 'mp:mock';

export const NORMAL_LATENCY_MS = { min: 300, max: 600 } as const;
export const SLOW_LATENCY_MS = 2500;

/** Reads the `mp:mock` switch. Anything but `slow` or `error` means normal behavior. */
export function readMockMode(): MockMode {
  try {
    const value = globalThis.localStorage?.getItem(MOCK_STORAGE_KEY);
    return value === 'slow' || value === 'error' ? value : 'normal';
  } catch {
    // localStorage can throw (blocked storage). Behave normally.
    return 'normal';
  }
}

/** How long a response takes in a mode: random 300 to 600 ms, or about 2.5 s when slow. */
export function latencyFor(mode: MockMode, random: () => number = Math.random): number {
  if (mode === 'slow') return SLOW_LATENCY_MS;
  const { min, max } = NORMAL_LATENCY_MS;
  return Math.round(min + random() * (max - min));
}

export type Wait = (ms: number) => Promise<unknown>;

/** The default wait is MSW's `delay`. Tests pass a no-op so they stay fast. */
export const defaultWait: Wait = (ms) => delay(ms);
