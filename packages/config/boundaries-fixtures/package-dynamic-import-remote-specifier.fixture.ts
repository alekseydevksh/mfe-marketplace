// as: packages/ui/src/fixture.ts
// expect: no-restricted-syntax
const loadHeader = () => import('header/Header');

export const value = loadHeader;
