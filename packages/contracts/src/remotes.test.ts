import { describe, expectTypeOf, it } from 'vitest';

import type { CartServiceModule, MocksModule, RemoteModuleId, RemoteModules } from './remotes';

describe('Scenario: Type check', () => {
  it('describes every exposed module of design 3.3', () => {
    expectTypeOf<RemoteModuleId>().toEqualTypeOf<
      | 'header/Header'
      | 'header/DebugCrash'
      | 'catalog/Routes'
      | 'catalog/DebugCrash'
      | 'catalog/mocks'
      | 'cart/Routes'
      | 'cart/CartService'
      | 'cart/CartStore'
      | 'cart/DebugCrash'
      | 'cart/mocks'
    >();
  });

  it('fails typecheck when a remote changes the shape of a module', () => {
    // `pnpm typecheck` proves these: an outdated shape is a compile error until the
    // contract is updated.
    const good: RemoteModules['cart/CartService'] = { init: () => () => undefined };
    expectTypeOf(good).toEqualTypeOf<CartServiceModule>();

    // @ts-expect-error `init` must return a dispose function, not void
    const bad: RemoteModules['cart/CartService'] = { init: () => undefined };

    // @ts-expect-error `handlers` is required
    const noHandlers: MocksModule = {};

    void bad;
    void noHandlers;
  });
});
