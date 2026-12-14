// Architecture rules (design.md 6.2, D12), enforced by lint.
//
// Two tools work together because neither is enough alone:
//  - `eslint-plugin-boundaries` classifies files by path and checks relative imports
//    between elements (apps and packages).
//  - `no-restricted-imports` and `no-restricted-syntax` cover what the plugin cannot see:
//    imports by workspace name (`@mp/catalog`, a pnpm symlink) and Module Federation remote
//    specifiers (`cart/CartService`), which are not files at all. Dynamic `import('x')` needs
//    its own selector because `no-restricted-imports` ignores it.
// `pnpm lint:boundaries-check` proves that every rule fires (see packages/config/scripts).
import { resolve } from 'node:path';

import boundaries from 'eslint-plugin-boundaries';

// The repository root. Every `files` glob below is relative to it (`basePath`), so the rules
// apply the same way when ESLint runs from the root or from any workspace directory.
const ROOT = resolve(import.meta.dirname, '../../..');

const APP_NAMES = ['shell', 'header', 'catalog', 'cart'];
const REMOTE_NAMES = ['header', 'catalog', 'cart'];
// Lowest first: a package may import only the ones before it.
const PACKAGE_ORDER = ['config', 'contracts', 'ui'];

/** Matches `cart` and `cart/anything` but not `./cart` or `cart-utils`. */
const specifierRegex = (names) => `^(${names.join('|')})(/|$)`;

/** Selectors for `import('name')` and `import('name/sub')`. */
const dynamicImportSelectors = (names, message) =>
  names.flatMap((name) => [
    { selector: `ImportExpression > Literal.source[value="${name}"]`, message },
    {
      selector: `ImportExpression > Literal.source[value=/^${name.replace('/', '\\/')}\\//]`,
      message,
    },
  ]);

/**
 * Restrictions for one workspace: static and dynamic imports of the given workspace names
 * and remote specifiers.
 * @param {{ workspaceNames: string[]; workspaceMessage: string; remoteNames: string[]; remoteMessage: string }} options
 */
const restrictions = ({ workspaceNames, workspaceMessage, remoteNames, remoteMessage }) => {
  const patterns = [
    {
      group: workspaceNames.flatMap((name) => [name, `${name}/**`]),
      message: workspaceMessage,
    },
  ];
  if (remoteNames.length > 0) {
    patterns.push({ regex: specifierRegex(remoteNames), message: remoteMessage });
  }
  return {
    'no-restricted-imports': ['error', { patterns }],
    'no-restricted-syntax': [
      'error',
      ...dynamicImportSelectors(workspaceNames, workspaceMessage),
      ...dynamicImportSelectors(remoteNames, remoteMessage),
    ],
  };
};

const appWorkspaceMessage =
  'Apps are never imported by workspace name. Share code through a package under packages/ instead.';
const packageWorkspaceMessage =
  'A package imports only lower packages (config < contracts < ui) and never an app.';
const packageRemoteMessage = 'Packages must not import apps or remote specifiers.';
const otherRemoteMessage = (own) =>
  `The ${own} remote must not import another remote. Communicate through typed events in @mp/contracts or URL params.`;

const appWorkspaceNames = APP_NAMES.map((name) => `@mp/${name}`);

export const boundariesRules = [
  {
    name: 'mp/boundaries/settings',
    plugins: { boundaries },
    settings: {
      'boundaries/root-path': ROOT,
      // Without this every relative TypeScript import is "unknown" and no policy fires.
      'import/resolver': { node: { extensions: ['.js', '.jsx', '.ts', '.tsx'] } },
      'boundaries/elements': [
        // Order matters: the shell is matched before the generic remote pattern.
        { type: 'shell', pattern: 'apps/shell' },
        { type: 'remote', pattern: 'apps/*', capture: ['app'] },
        { type: 'package-config', pattern: 'packages/config' },
        { type: 'package-contracts', pattern: 'packages/contracts' },
        { type: 'package-ui', pattern: 'packages/ui' },
      ],
    },
  },
  {
    // Only source files are part of the architecture. Tooling files at a workspace root
    // (vitest and rsbuild configs, scripts, fixtures) are not.
    name: 'mp/boundaries/dependencies',
    basePath: ROOT,
    files: ['apps/*/src/**', 'packages/*/src/**'],
    rules: {
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          policies: [
            // Apps may import from packages only (never from another app).
            {
              from: { element: { types: ['shell', 'remote'] } },
              allow: {
                to: { element: { types: ['package-config', 'package-contracts', 'package-ui'] } },
              },
            },
            // Packages: config < contracts < ui. A package imports only lower ones.
            {
              from: { element: { type: 'package-contracts' } },
              allow: { to: { element: { type: 'package-config' } } },
            },
            {
              from: { element: { type: 'package-ui' } },
              allow: { to: { element: { types: ['package-config', 'package-contracts'] } } },
            },
          ],
        },
      ],
    },
  },
  {
    // The shell is the only place allowed to use remote specifiers.
    name: 'mp/boundaries/shell',
    basePath: ROOT,
    files: ['apps/shell/**'],
    rules: restrictions({
      workspaceNames: appWorkspaceNames,
      workspaceMessage: appWorkspaceMessage,
      remoteNames: [],
      remoteMessage: '',
    }),
  },
  ...REMOTE_NAMES.map((own) => ({
    name: `mp/boundaries/remote-${own}`,
    basePath: ROOT,
    files: [`apps/${own}/**`],
    rules: restrictions({
      workspaceNames: appWorkspaceNames,
      workspaceMessage: appWorkspaceMessage,
      remoteNames: REMOTE_NAMES.filter((name) => name !== own),
      remoteMessage: otherRemoteMessage(own),
    }),
  })),
  ...PACKAGE_ORDER.map((own, index) => ({
    name: `mp/boundaries/package-${own}`,
    basePath: ROOT,
    files: [`packages/${own}/**`],
    rules: restrictions({
      // Apps and every package that is not lower than this one (including itself by name).
      workspaceNames: [
        ...appWorkspaceNames,
        ...PACKAGE_ORDER.slice(index).map((name) => `@mp/${name}`),
      ],
      workspaceMessage: packageWorkspaceMessage,
      remoteNames: REMOTE_NAMES,
      remoteMessage: packageRemoteMessage,
    }),
  })),
];
