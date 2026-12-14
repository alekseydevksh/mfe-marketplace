# Boundaries

Micro-frontends only stay independent if nothing quietly couples them. These
rules are enforced by lint on every pull request (decision D12 in
`openspec/changes/build-marketplace/design.md`). They are not a convention.

## The rules

| #   | Rule                                                                                                                           | Enforced by                                                                                   |
| --- | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| 1   | An app (`shell`, `header`, `catalog`, `cart`) imports only from `packages/*`, never from another app.                          | `boundaries/dependencies`                                                                     |
| 2   | Packages follow the order `config` < `contracts` < `ui`. A package imports only lower ones. `config` imports no package.       | `boundaries/dependencies`                                                                     |
| 3   | A package never imports an app.                                                                                                | `boundaries/dependencies` and `no-restricted-imports`                                         |
| 4   | No file imports an app by its workspace name (`@mp/shell`, `@mp/header`, `@mp/catalog`, `@mp/cart`).                           | `no-restricted-imports`                                                                       |
| 5   | Only the shell uses remote specifiers (`header/*`, `catalog/*`, `cart/*`). A remote may use only its own. A package uses none. | `no-restricted-imports` (static imports) and `no-restricted-syntax` (`import('cart/Routes')`) |

Why two tools: `eslint-plugin-boundaries` classifies files by path, so it sees
relative imports between apps and packages. It does not see imports by workspace
name (a pnpm symlink in `node_modules`) and a Module Federation specifier is not
a file at all. `no-restricted-imports` covers those two cases.

The configuration is in `packages/config/eslint/boundaries.mjs` and is part of
the shared base config, so every app and package gets it. Its `files` globs are
anchored to the repository root (`basePath`), so they apply the same way when ESLint
runs from the root or from a workspace. `boundaries/dependencies` checks only
`apps/*/src/**` and `packages/*/src/**`; tooling files at a workspace root are outside the architecture.

When apps need to talk to each other, use the shell, typed events from
`@mp/contracts`, or URL search params.

## Example violation

In `apps/header/src/Header.tsx`:

```ts
import { router } from '../../shell/src/router'; // rule 1
import { Routes } from '@mp/catalog'; // rule 4
import { init } from 'cart/CartService'; // rule 5
```

`pnpm lint` reports each line as an error, for example:

```
There is no policy allowing dependencies from elements of type "remote" and captured values: app="header" to elements of type "shell"   boundaries/dependencies
'@mp/catalog' import is restricted from being used by a pattern. Apps are never imported by workspace name. ...   no-restricted-imports
'cart/CartService' import is restricted from being used by a pattern. The header remote must not import another remote. ...   no-restricted-imports
```

The fix is to emit or listen to an event from `@mp/contracts`, for example
`cart:updated`, instead of reaching into the other app.

## Proving the rules fire

A lint rule that silently stops working is worse than no rule. `pnpm lint:boundaries-check`
lints the files in `packages/config/boundaries-fixtures/` and fails if any of them
is not reported by the expected rule.

- Each `*.fixture.ts` starts with two header lines: `// as: <path>` is the
  location the file pretends to live at (rules classify by location), and
  `// expect: <rule>` is the rule that must report it, or `none` for code that
  must stay allowed.
- The check lints them with the real shared config (`baseConfig`), so removing the
  boundary rules from it makes the check fail. Only type-aware parsing is off.
- Fixtures are ignored by normal `pnpm lint` and are not part of any TypeScript project.
- Relative imports inside a fixture are written for its pretend location and
  point at real files.

To add a rule, add a violating fixture and an `allowed-*` fixture next to it.
To see the check fail, change `default: 'disallow'` to `'allow'` in
`packages/config/eslint/boundaries.mjs` and run it.

## Known limits

- Remote specifiers passed as strings at runtime (`loadRemote('cart/Routes')`)
  are not detected. The shell's `loadRemoteModule` helper is the only place that
  should call the runtime, and review keeps it that way.
- Rules 4 and 5 match names by regex. A new remote must be added to the lists in
  `packages/config/eslint/boundaries.mjs`.
