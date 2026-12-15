// Fixed ports of the e2e servers. The first four match `apps/shell/public/remotes.json`, so the
// shell's own `remotes.json` works unchanged. The fifth serves a second catalog build.

export const PORTS = {
  shell: 3000,
  header: 3001,
  catalog: 3002,
  cart: 3003,
  catalogNext: 3012,
  // Switch servers: serve the header and catalog builds and can be turned down and up by a test.
  headerSwitch: 3021,
  catalogSwitch: 3022,
};

/** Folder name under `e2e/.build` of the second catalog build, and the version it carries. */
export const NEXT_CATALOG = 'catalog-next';
export const NEXT_CATALOG_VERSION = '9.9.9';
