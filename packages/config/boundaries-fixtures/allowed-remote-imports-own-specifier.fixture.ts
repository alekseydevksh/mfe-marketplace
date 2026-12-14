// as: apps/header/src/fixture.ts
// expect: none
const loadHeader = () => import('header/Header');

export const value = loadHeader;
