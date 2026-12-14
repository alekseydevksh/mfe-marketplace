import { describe, expect, it } from 'vitest';

import { assertModuleShape, RemoteLoadError } from './module-shape';

describe('assertModuleShape', () => {
  it('accepts function and exotic components', () => {
    expect(() => assertModuleShape('header/Header', { default: () => null })).not.toThrow();
    expect(() =>
      assertModuleShape('catalog/Routes', { default: { $$typeof: Symbol.for('react.memo') } }),
    ).not.toThrow();
  });

  it('accepts a cart service and mocks module', () => {
    expect(() =>
      assertModuleShape('cart/CartService', { init: () => () => undefined }),
    ).not.toThrow();
    expect(() => assertModuleShape('catalog/mocks', { handlers: [] })).not.toThrow();
  });

  it('Invalid module shape: rejects modules that do not match their contract as load errors', () => {
    for (const [id, mod] of [
      ['header/Header', { default: 'text' }],
      ['cart/Routes', {}],
      ['cart/CartService', { default: () => undefined }],
      ['cart/mocks', { handlers: {} }],
      ['catalog/Routes', null],
      ['header/Header', { default: { $$typeof: Symbol.for('react.element') } }],
    ] as const) {
      expect(() => assertModuleShape(id, mod)).toThrow(RemoteLoadError);
    }
  });

  it('accepts DebugCrash components of every remote and rejects a wrong shape', () => {
    for (const id of ['header/DebugCrash', 'catalog/DebugCrash', 'cart/DebugCrash'] as const) {
      expect(() => assertModuleShape(id, { default: () => null })).not.toThrow();
      expect(() => assertModuleShape(id, { default: 1 })).toThrow(RemoteLoadError);
    }
  });
});
