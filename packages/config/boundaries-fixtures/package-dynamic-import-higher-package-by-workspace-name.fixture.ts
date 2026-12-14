// as: packages/contracts/src/fixture.ts
// expect: no-restricted-syntax
const loadUi = () => import('@mp/ui');

export const value = loadUi;
