// as: apps/shell/src/fixture.ts
// expect: no-restricted-syntax
const loadCatalog = () => import('@mp/catalog');

export const value = loadCatalog;
