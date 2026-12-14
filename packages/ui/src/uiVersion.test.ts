import { describe, expect, it } from 'vitest';

import pkg from '../package.json';
import { uiVersion } from './uiVersion';

describe('uiVersion', () => {
  it('is the version from package.json', () => {
    expect(uiVersion).toBe(pkg.version);
    expect(uiVersion).toMatch(/^\d+\.\d+\.\d+/);
  });
});
