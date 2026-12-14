// as: apps/catalog/src/fixture.ts
// expect: no-restricted-syntax
const loadCart = () => import('cart/Routes');

export const value = loadCart;
