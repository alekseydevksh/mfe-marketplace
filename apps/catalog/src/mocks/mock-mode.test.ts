import { afterEach, describe, expect, it } from 'vitest';

import {
  latencyFor,
  MOCK_STORAGE_KEY,
  NORMAL_LATENCY_MS,
  readMockMode,
  SLOW_LATENCY_MS,
} from './mock-mode';

afterEach(() => localStorage.clear());

describe('readMockMode', () => {
  it('is normal when nothing is set or the value is unknown', () => {
    expect(readMockMode()).toBe('normal');
    localStorage.setItem(MOCK_STORAGE_KEY, 'whatever');
    expect(readMockMode()).toBe('normal');
  });

  it('reads slow and error from localStorage["mp:mock"]', () => {
    localStorage.setItem(MOCK_STORAGE_KEY, 'slow');
    expect(readMockMode()).toBe('slow');
    localStorage.setItem(MOCK_STORAGE_KEY, 'error');
    expect(readMockMode()).toBe('error');
  });
});

describe('latencyFor', () => {
  it('Realistic behavior: normal latency is between 300 and 600 ms', () => {
    expect(latencyFor('normal', () => 0)).toBe(NORMAL_LATENCY_MS.min);
    expect(latencyFor('normal', () => 1)).toBe(NORMAL_LATENCY_MS.max);
    for (let i = 0; i < 50; i += 1) {
      const ms = latencyFor('normal');
      expect(ms).toBeGreaterThanOrEqual(300);
      expect(ms).toBeLessThanOrEqual(600);
    }
  });

  it('slow mode takes about 2.5 s', () => {
    expect(latencyFor('slow')).toBe(SLOW_LATENCY_MS);
    expect(SLOW_LATENCY_MS).toBe(2500);
  });
});
