# Stack verification (Step 0)

Date: 2026-12-13. Environment: macOS, Node v24.22.2, pnpm 12.21.0, Chrome (via Playwright `channel: 'chrome'`).

This document records what was checked before any product code exists. Later steps must use the versions and findings below. If a later step finds a conflict with this file, report it and propose an update.

Evidence levels used in this file:

- **Ran**: I installed it and ran it in a throwaway prototype (outside the repository).
- **Peers**: I read the package's published `peerDependencies` and `engines` with `pnpm view`. No run.
- **Docs**: I read a source (official docs or a release announcement). Secondary sources are marked.
- **Not checked**: no evidence yet. The step that first needs it must check it.

## 1. Pinned versions

Versions are the latest stable on the npm registry on 2026-12-13. Pin exact versions in `package.json` (no `^`) and let Dependabot propose updates.

| Tool                                     | Pin                            | Evidence           | Note                                                                                                                    |
| ---------------------------------------- | ------------------------------ | ------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| Node                                     | 24.x LTS (`.nvmrc`: `24`)      | Ran (24.22.2)      | Node 26 is also LTS now (26.15.0). Everything I ran used 24. Chosen by the human.                                       |
| pnpm                                     | `packageManager: pnpm@12.21.0` | Ran (12.21.0)      | This is the tested version. 12.29.0 is newer and was not run. Update it later through Dependabot, with CI as the check. |
| Turborepo (`turbo`)                      | 2.11.14                        | Not checked        | First used in Step 1.                                                                                                   |
| TypeScript                               | **6.0.3** (not 7)              | Ran, Docs          | TypeScript 7.0.2 is the latest, but `typescript-eslint` 8.75.0 requires `<6.1.0`. See deviation 1.                      |
| React, React DOM                         | 19.3.1                         | Ran                | `@types/react` 19.3.3, `@types/react-dom` 19.3.0                                                                        |
| React Router                             | 8.5.4                          | Ran                | Needs Node >=22.22 and React >=19.2.7. See deviation 2.                                                                 |
| Rsbuild (`@rsbuild/core`)                | 2.3.10                         | Ran                | Needs Node ^20.19 or >=22.12.                                                                                           |
| `@rsbuild/plugin-react`                  | 2.1.1                          | Ran                | Peer `@rsbuild/core` ^2.                                                                                                |
| `@module-federation/enhanced`            | 2.9.7                          | Ran                | Peer typescript up to ^7.                                                                                               |
| `@module-federation/rsbuild-plugin`      | 2.9.7                          | Ran                | Peer `@rsbuild/core` ^1.3.21 or ^2.                                                                                     |
| TanStack Query (`@tanstack/react-query`) | 5.108.7                        | Peers              | Peer React ^18 or ^19. Not run.                                                                                         |
| Zustand                                  | 5.1.0                          | Peers              | Not run.                                                                                                                |
| Zod                                      | 4.6.7                          | Ran                | Used `z.object`, `z.literal`, `z.email()`. See finding 11.                                                              |
| MSW                                      | 3.0.10                         | Ran                | ESM only, Node >=22.12, TypeScript >=5.9. See finding 7.                                                                |
| `@sentry/react`                          | 11.27.0                        | Peers, Docs        | Peer `react-router` 6, 7 or 8. `init` and source map upload not run.                                                    |
| `@sentry/cli`                            | 4.8.0                          | Ran (help only)    | Has `sourcemaps inject` and `upload`. No upload was run (needs a token).                                                |
| Changesets (`@changesets/cli`)           | 3.2.0                          | Ran                | See finding 9.                                                                                                          |
| ESLint                                   | **10.17.0** (spec says 9)      | Ran                | See deviation 3.                                                                                                        |
| `typescript-eslint`                      | 8.75.0                         | Ran                | Peer ESLint ^8.57, ^9 or ^10; TypeScript `>=4.8.4 <6.1.0`.                                                              |
| `eslint-plugin-react-hooks`              | 7.1.1                          | Ran                | Flat config: `reactHooks.configs.flat.recommended`.                                                                     |
| `eslint-plugin-boundaries`               | 7.4.5                          | Ran                | New rule API. See finding 6.                                                                                            |
| Prettier                                 | 3.10.2                         | Not checked        | First used in Step 1.                                                                                                   |
| Vitest                                   | 5.1.2                          | Ran                | Pulls Vite 8.4.2 as a peer.                                                                                             |
| `@testing-library/react`                 | 16.3.3                         | Ran                | Needs `@testing-library/dom` 10.4.2 as a peer.                                                                          |
| jsdom                                    | 31.2.0                         | Ran                |                                                                                                                         |
| Playwright (`@playwright/test`)          | 1.66.0                         | Ran (library only) | I launched the system Chrome with `playwright@1.66.0`. The test runner was not used.                                    |

## 2. Compatibility findings

What was checked, how, and the result.

1. **Rsbuild 2 + Module Federation 2 + React 19 builds** (Ran). Host and remote built with Rsbuild 2.3.10, `pluginModuleFederation` and TypeScript 6.0.3. The remote build emits `mf-manifest.json`, `mf-stats.json` and `@mf-types.zip`.
2. **Runtime registry** (Ran). The host registers remotes at runtime from `public/remotes.json`: `registerRemotes([{ name, entry }])` then `loadRemote('remote/Routes')`, both imported from `@module-federation/enhanced/runtime`. The host config has `remotes: {}`. The remote rendered in the browser, in production builds and in dev servers.
3. **Async bootstrap** (Ran). Both apps use `index.ts` with `import('./bootstrap')`. I did not test the failure without it. The gotcha stays documented in design.md section 7.
4. **React Router from a remote under the host router** (Ran). The remote renders `Link`, `useLocation` and `useNavigate` from `react-router` (shared singleton). Inside the host's `createBrowserRouter`, the remote showed the host's pathname, a `Link` click changed the host URL, Back worked, and `navigate('/catalog?x=1')` updated the URL. No console errors.
5. **Remote down** (Ran). With the remote stopped, `/` still rendered. `/catalog` failed with `Failed to get manifest. #RUNTIME-003`, caught by the router's error element. `RemoteBoundary` (Step 16) must catch this error.
6. **ESLint flat config + `eslint-plugin-boundaries` 7** (Ran). See "Boundaries" below.
7. **MSW 3 with Module Federation** (Ran). A remote exposed `./mocks` with handlers built from its own `http` and `HttpResponse`. The host created the worker with `setupWorker` from `msw/browser`, called `worker.use(...handlers)` and fetched `/api/ping`. The mock answered in both variants: `msw` shared as a singleton and `msw` not shared. The shared variant listed only the bare specifier `msw`, not `msw/browser`. So the claim in D13 and design 6.1 ("`msw` must be shared") was **not required** in this scenario. The human chose to keep `msw` shared for now (section 7).
8. **Vitest 5 + Testing Library + jsdom + Zod 4** (Ran). One test with a React render and a Zod schema passed. Vitest 5 uses Vite 8 and oxc, and ignores the `esbuild` option. JSX worked without extra config.
9. **Changesets with private packages** (Ran). `changeset version` bumped private packages when `"privatePackages": { "version": true, "tag": false }` was set. `changeset init` is interactive in 3.2.0 (it asks about the GitHub integration), so the config must be written by hand.
10. **Sentry** (Peers, Docs). `@sentry/react` 11.27.0 accepts React 17 to 19 and React Router 6 to 8. The v10 to v11 migration changes `sendDefaultPii` to `dataCollection`, moves tracing to span streaming and drops `@sentry/types`. `sentry-cli` 4.8.0 offers `sourcemaps inject` and `sourcemaps upload`. A real upload and a DSN-less `init` were **not run**.
11. **Zod 4** (Ran). `z.email()` replaces `z.string().email()`. Use the top-level helpers in new code.

### Boundaries

- The plugin needs the setting `'import/resolver': { node: { extensions: ['.js', '.jsx', '.ts', '.tsx'] } }`. Without it every relative TypeScript import is "unknown" and no policy fires. No extra package is needed (`eslint-import-resolver-node` is a dependency).
- Elements are classified with `settings['boundaries/elements']`, and rules use `boundaries/dependencies` with `policies`. The old `boundaries/element-types` is deprecated.
- A relative import from `apps/a` to `apps/b` was reported by `boundaries/dependencies`. An import from an app to a package was allowed.
- An import by workspace name (`@mp/b`, a pnpm symlink into `node_modules`) was **not** reported by `boundaries`. `no-restricted-imports` with the pattern `@mp/b` did report it. Step 8 must keep both rules and test the workspace-name case in `lint:boundaries-check`.

## 3. Gotchas found while prototyping (add to design.md section 7 when approved)

1. **Production remotes need an absolute `output.assetPrefix`.** Without it the manifest has a relative `publicPath`, the host asks its own origin for the remote's JS and gets HTML (`Unexpected token '<'`, `#RUNTIME-001`). With `output.assetPrefix` set to the remote's URL, the manifest `publicPath` is absolute. Use an env var (for example `PUBLIC_ASSET_PREFIX`) set per deployment.
2. **Never mix a production host with a development remote (or the reverse).** A dev remote (`react/jsx-dev-runtime`) failed with `dispatcher.getOwner is not a function` under a production host build. Both on dev servers, and both production builds, worked. Local checks that combine them must use the same mode.
3. **The Module Federation plugin warns when `server.cors` is `true`.** It adds `Access-Control-Allow-Headers: *` itself and recommends an allowlist of origins: `server.cors: { origin: [...] }`.
4. **The remote build generates federated types** (`@mf-types.zip`, "Federated types created correctly"). With dynamic remotes the host does not use them (D7). Decide in Step 2 whether to turn type generation off in the shared Rsbuild helper to keep builds quiet and offline.
5. **`RouterProvider` comes from `react-router/dom`** in React Router 8. `react-router-dom` no longer exists. `createBrowserRouter` is still exported from `react-router`.
6. **`@testing-library/react` needs `@testing-library/dom` installed explicitly.**

## 4. Deviations from design.md

1. **TypeScript 6.0.3, not 7.** `typescript-eslint` 8.75.0 declares `typescript >=4.8.4 <6.1.0`. Revisit when `typescript-eslint` supports 7. `@module-federation/enhanced` already accepts 7. Section 4 of design.md says "latest stable", so this is a documented exception.
2. **React Router 8, not 7.** The design says "React Router" without a major version, and D6 and the specs are unaffected. Minimums: Node >=22.22 and React >=19.2.7. `react-router-dom` is removed.
3. **ESLint 10, not 9.** Section 4 says "ESLint 9 flat config". All plugins I ran accept ESLint 10 and flat config worked. Task 2.2 should say "ESLint 10 flat config".
4. **Rsbuild 2** (design says Rsbuild without a major version). `@rsbuild/plugin-react` 2.x needs Rsbuild 2. No conflict found.
5. **MSW 3** (design says MSW). ESM only, Node >=22.12, TypeScript >=5.9.

## 5. Review of decisions D1 to D19

"Confirmed" means no evidence against it. "Not checked" means Step 0 had no way to test it.

| Decision                                | Result                                    | Evidence                                                                               |
| --------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------- |
| D1 Use micro-frontends                  | Confirmed                                 | Prototype shows composition and failure isolation.                                     |
| D2 pnpm + Turborepo                     | Confirmed for pnpm, Turborepo not checked | pnpm workspaces worked in the prototype. Turborepo is first used in Step 1.            |
| D3 Module Federation 2.0                | Confirmed                                 | Findings 1, 2, 4, 5.                                                                   |
| D4 Rsbuild                              | Confirmed (Rsbuild 2)                     | Finding 1.                                                                             |
| D5 No Next.js                           | Not checked                               | No evidence gathered in this step.                                                     |
| D6 React Router in the shell            | Confirmed                                 | Finding 4.                                                                             |
| D7 Runtime registry                     | Confirmed                                 | Finding 2. Gotcha 1 (absolute `assetPrefix`) applies.                                  |
| D8 Events and URL contracts             | Not checked                               | Events are built in Step 4.                                                            |
| D9 Zod with a versioned envelope        | Confirmed for the library                 | Finding 11. Events are built in Step 4.                                                |
| D10 Query and Zustand per remote        | Not checked                               | Peers only.                                                                            |
| D11 Headless `CartService`              | Not checked                               | Exposed modules are loadable (`./mocks` was loaded as a non-UI module).                |
| D12 ESLint boundaries                   | **Challenge**                             | Plugin API changed (finding 6). Workspace-name imports are not caught by `boundaries`. |
| D13 MSW, shared singleton               | **Challenge**                             | The mock worked with `msw` not shared (finding 7). The shared requirement is unproven. |
| D14 Sentry once in the shell            | Not checked                               | Peers and migration notes only (finding 10).                                           |
| D15 Changesets                          | Confirmed                                 | Finding 9.                                                                             |
| D16 CSS Modules and tokens              | Not checked                               | Used first in Step 5.                                                                  |
| D17 Vitest, Testing Library, Playwright | Confirmed for Vitest and Testing Library  | Finding 8. Playwright launched Chrome. The test runner was not used.                   |
| D18 GitHub Actions + Cloudflare Pages   | Not checked                               | Step 3 and Step 21.                                                                    |
| D19 Human-reviewed AI workflow          | Confirmed                                 | Applies to the process itself.                                                         |

## 6. Decision log entries (approved by the human, applied to design.md)

- 2026-12-13, Step 0: **Pin TypeScript 6.0.3.** Reason: `typescript-eslint` does not accept TypeScript 7. Alternatives: TypeScript 7 without type-aware lint (loses lint rules), the `@typescript/typescript6` compatibility package.
- 2026-12-13, Step 0: **ESLint 10, React Router 8, Rsbuild 2, MSW 3.** Reason: current stable, all peer ranges and the prototype agree. Alternatives: older majors (more docs, no benefit).
- 2026-12-13, Step 0: **Keep `no-restricted-imports` next to `eslint-plugin-boundaries`.** Reason: workspace-name imports are not classified by `boundaries` 7 in the prototype.
- 2026-12-13, Step 0: **Keep `msw` shared until Step 9 tests the not-shared variant.** Reason: the prototype did not need it, but sharing costs nothing.
- 2026-12-13, Step 0: **Node 24 LTS** and **turn off Module Federation type generation** in the shared Rsbuild helper (Step 2).

## 7. Questions and answers

1. **Node 24 or Node 26?** Answer: Node 24 (`.nvmrc`: `24`).
2. **Keep `msw` in the shared list?** Answer: yes, keep it (decided again at Step 9).
3. **Type generation for remotes:** Answer: turn it off in the shared Rsbuild helper (Step 2).
4. **Decision log entries in section 6:** Answer: approved and applied to `design.md`.

## 8. Prototype notes

- Location: `scratchpad/proto` (host on :3000, remote on :3002) and `scratchpad/tool` (ESLint, Vitest, Changesets, Sentry CLI), both under the session scratchpad directory, **outside this repository**. They are not copied into the repo.
- Prototype shape: the host has no static `remotes`. It fetches `/remotes.json`, registers the remote, lazy-loads `remote/Routes` under `createBrowserRouter`, and creates an MSW worker that uses handlers from `remote/mocks`. The remote exposes `./Routes` and `./mocks`, and runs standalone under a `MemoryRouter`.
- Browser checks used Playwright 1.66.0 with the system Chrome. Assertions: remote text, `Link` click URL, Back, `navigate`, console errors, the mock response, and the remote-down case.

## 9. Not verified in this step

- Turborepo, Prettier, Playwright test runner, TanStack Query, Zustand.
- Sentry: `init` with and without a DSN, source map `inject` and `upload` with debug IDs (deferred to Step 17 by agreement).
- Cloudflare Pages `_headers` and `_redirects`, GitHub Actions, Dependabot.
- Next.js claims in D5.
- Failure of a missing async bootstrap (skipped on purpose by agreement), and a version mismatch of a shared singleton.

## Sources

- npm registry data from `pnpm view` (versions, `peerDependencies`, `engines`), 2026-12-13.
- Module Federation Rsbuild plugin README: https://cdn.jsdelivr.net/npm/@module-federation/rsbuild-plugin@2.9.7/README.md (the module-federation.io pages I fetched returned only the homepage, so API names were confirmed by running them).
- React Router v7 to v8 upgrade guide: https://reactrouter.com/upgrading/v7
- MSW v3 release coverage (secondary): https://infoq.com/news/2026/11/mock-service-worker-v3
- TypeScript 7.0 announcement: https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/. The reason for the pin is only the `typescript-eslint` peer range from the npm registry. I did not verify why typescript-eslint does not support 7 yet.
- Sentry v10 to v11 migration: https://docs.sentry.io/platforms/javascript/migration/v10-to-v11/
- `eslint-plugin-boundaries` 7.4.5 README (installed package).
