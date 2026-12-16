# Tasks: build-marketplace

**Current step: Step 23**

## How to use this file

- The agent works on **one step at a time**: the first step that is not fully ticked.
- `[ ]` not done · `[x]` done and verified · `[-]` skipped on purpose (add a note why) · `[!]` blocked (add a note).
- The agent ticks an item only after it ran the check. It never deletes or reorders ticked items.
- Every step ends with the same three items: **Report presented**, **Committed by human**. The agent ticks the report item. At the start of the next step it ticks "Committed by human" if the commit is visible in `git log`.
- A step marked `Plan mode: yes` starts in plan mode (plan, approval, then edits).
- Every spec scenario a step touches gets a test in that step. The Step Report maps scenarios to tests.
- A Stop hook (`.claude/hooks/verify.sh`) runs the existing CI-equivalent scripts and blocks the agent from finishing on a red check.
- Before committing, the human runs `/code-review` on the working tree.
- "Reads" lists the files to read before starting. "Branch" and "Commit" are suggestions. The agent adjusts the commit message to what actually changed.
- CI-equivalent commands (`pnpm lint`, `typecheck`, `test`, `build`, and later `lint:boundaries-check`, `e2e`) must pass locally before a step is reported done. Skip commands that do not exist yet and say so in the report.

## Human-only tasks (the agent cannot do these)

- [x] H1. Create the GitHub repository `mfe-marketplace` and run `git init`, set `origin`, make the initial commit of the spec pack on `main` (before Step 0)
  - Verified by the agent (read-only): `git log` shows `60a1e0e chore: add openspec brief, agent rules and stop hook` and `git remote -v` shows `origin`.
- [ ] H2. After the first green CI run (Step 3): enable branch protection on `main` using `docs/ci.md`
- [x] H3. Before Step 17: create a Sentry project and put the DSN into your local `.env` (optional; the app works without it)
  - Done. Production too (2026-12-16): `PUBLIC_SENTRY_DSN` and `PUBLIC_SENTRY_ENV=demo` are set in the `mp-shell` Pages project. A test error thrown from the console of `mp-shell.pages.dev` arrived in Sentry with `environment=demo`. Source maps are not uploaded yet (17.6).
- [x] H4. Before Step 21: create four Cloudflare Pages projects and add environment variables as described in `docs/deployment.md`
  - Done 2026-12-16: `mp-shell`, `mp-header`, `mp-catalog`, `mp-cart` on `*.pages.dev`, built from `main`, build watch paths set per app.
- [ ] H5. After Step 23: tag `v1.0.0`, create the GitHub release
- [x] H6. Before the repository goes public: replace the copyright holder in `LICENSE` (now "mfe-marketplace contributors") with the real author or organization name (Step 1 review)
  - Done 2026-12-16: the copyright holder in `LICENSE` is now `alekseydevksh` (name given by the human).

---

## Step 0: Stack preflight (analysis only, no product code)

Reads: `design.md` sections 2 and 4, `project.md`
Branch: `step/00-stack-preflight` · Commit: `docs: add stack verification report`

- [x] 0.1 Look up the current stable version of every tool in `design.md` section 4 (Node LTS, pnpm, Turborepo, TypeScript, React, React Router, Rsbuild, `@module-federation/enhanced`, `@module-federation/rsbuild-plugin`, TanStack Query, Zustand, Zod, MSW, `@sentry/react`, `@sentry/cli`, Changesets, ESLint, typescript-eslint, `eslint-plugin-boundaries`, Vitest, Testing Library, Playwright)
- [x] 0.2 Verify compatibility from official docs: Rsbuild with the Module Federation plugin and React; runtime API (`init`, `registerRemotes`, `loadRemote`) and the manifest name; async bootstrap requirement; React Router data router used from a remote under a host router; `msw` as a shared singleton; ESLint flat config with `eslint-plugin-boundaries`; Sentry source map upload with debug IDs; Changesets with private packages
  - Ticked after the human agreed to defer two parts. Verified by running: Rsbuild + Module Federation + React, runtime API and manifest name, React Router data router from a remote, `msw` sharing, ESLint flat config with boundaries, Changesets with private packages. Deferred by agreement with the human: Sentry source map `inject` and `upload` with debug IDs (moved to Step 17, needs a token for `upload`), and the failure without async bootstrap (skipped on purpose; the pattern is mandatory anyway). See `docs/stack-verification.md` section 9.
- [x] 0.3 Build a throwaway prototype **outside the repository** (a temp folder): one host and one remote, remote loaded at runtime from a `remotes.json`. Record what worked and what did not. Do not copy it into the repo
- [x] 0.4 Review decisions D1 to D19 in `design.md`: for each, write "confirmed" or "challenge" with evidence
  - All 19 are in `docs/stack-verification.md` section 5: 9 confirmed, 1 partly confirmed (D2: pnpm yes, Turborepo not checked), 2 challenged (D12, D13), and 7 marked "not checked" because Step 0 has no way to test them (D5, D8, D10, D11, D14, D16, D18). That is 19. The human accepted these as deferred. Where each is first checked: D2 Turborepo Step 1, D5 no step (design rationale only), D8 Step 4, D10 and D11 Steps 12 and 19, D14 Step 17, D16 Step 5, D18 Steps 3 and 21.
- [x] 0.5 Write `docs/stack-verification.md`: pinned versions table, compatibility findings, deviations from `design.md`, open questions, prototype notes
- [x] 0.6 If any decision must change: propose an entry for the "Decision log" in `design.md` and ask the human before editing decisions
  - Proposed in `docs/stack-verification.md` section 6. The human approved them and they were applied to the `design.md` Decision log (and section 4: ESLint 10).
- [x] Verify: `docs/stack-verification.md` lists exact versions to pin; no application code was added to the repo
- [x] Report presented (with proposed branch, commit message, PR text)
- [x] Committed by human (`fd2db51 docs: add stack verification report` in `git log`)

## Step 1: Repository bootstrap

Reads: `project.md`, `design.md` sections 4 and 5
Branch: `step/01-bootstrap` · Commit: `chore: bootstrap pnpm and turborepo monorepo`

- [x] 1.1 Extend the existing `.gitignore` if needed (it already covers `.DS_Store`, node_modules, dist, .turbo, `.env*` except examples, test-results, playwright-report), and add `.editorconfig`, `.prettierrc`, `.nvmrc`, `.npmrc` using the versions from `docs/stack-verification.md`
- [x] 1.2 Root `package.json` (private, `packageManager` pinned, scripts `build`, `dev`, `lint`, `typecheck`, `test`, `format`) and `pnpm-workspace.yaml` (`apps/*`, `packages/*`)
  - Step 0 note: use the exact pins from `docs/stack-verification.md`: Node 24 (`.nvmrc`: `24`), `packageManager: pnpm@12.21.0`, TypeScript 6.0.3 (not 7; typescript-eslint does not support 7). See the design.md Decision log, 2026-12-13.
- [x] 1.3 `turbo.json` with tasks and dependency order (`build` depends on `^build`), caching on
- [x] 1.4 `tsconfig.base.json` (strict, `moduleResolution: bundler`, `jsx: react-jsx`, `noUncheckedIndexedAccess`)
- [x] 1.5 `README.md` stub (title, "work in progress", link to `openspec/README.md`) and `LICENSE` (MIT)
- [x] 1.6 Confirm the provided files are in place: `CLAUDE.md`, `AGENTS.md`, `.claude/settings.json`, `.github/pull_request_template.md`, `openspec/`
- [x] Verify: `pnpm install` works and `pnpm turbo run build` runs (even with nothing to build)
- [x] Report presented
- [x] Committed by human (`ef241ba chore: bootstrap pnpm and turborepo monorepo` in `git log`)

## Step 2: Shared config package

Reads: `design.md` section 6 (6.1, 6.2, 6.6)
Branch: `step/02-shared-config` · Commit: `chore(config): add shared ts, eslint and rsbuild config`

- [x] 2.1 `packages/config` (`@mp/config`): tsconfig presets (`react-app`, `library`)
  - Step 1 review note: `tsconfig.base.json` sets `noEmit: true`, `verbatimModuleSyntax` and `isolatedModules`. Decide here whether the `library` preset overrides `noEmit` (for declarations or `composite`) and whether Node-side config files need different settings.
  - Step 2 decision: the `library` and `react-app` presets keep `noEmit: true` (internal source packages, no build step, design 6.6) and a `node` preset covers config files and scripts. All three extend `packages/config/tsconfig/base.json`, which is now the single source; the root `tsconfig.base.json` extends it. Reason: a relative `extends` to the repo root breaks when the preset is reached through the `node_modules` symlink (found with a throwaway app, removed).
- [x] 2.2 ESLint 9 flat config base: typescript-eslint, react-hooks, import ordering, Prettier compatibility
  - Step 0 note: use ESLint 10 and the pinned versions from `docs/stack-verification.md` (see the design.md Decision log, 2026-12-13).
  - Step 2 decision: import ordering uses `eslint-plugin-simple-import-sort` (approved by the human, Decision log 2026-12-13, Step 2) plus `no-duplicate-imports` and `consistent-type-imports`. No `eslint-config-prettier` is needed because no formatting rules are enabled.
- [x] 2.3 Rsbuild helper: CORS enabled, `source.include` for workspace packages, `PUBLIC_*` env, defines for `PUBLIC_APP_VERSION` and `PUBLIC_GIT_SHA`
  - Step 0 note (second): production remotes need an absolute `output.assetPrefix` from an env var (for example `PUBLIC_ASSET_PREFIX`), and `server.cors` must be an origin allowlist, not `true` (design.md section 7, items 11 and 13).
  - Step 0 note: also turn off Module Federation type generation (`dts`) in this helper (design.md Decision log, 2026-12-13).
- [x] 2.4 Root `eslint.config.mjs` using the base config; root Vitest setup (workspace mode)
- [x] Verify: `pnpm lint` and `pnpm typecheck` run through Turborepo and pass
- [x] Report presented
- [x] Committed by human (`b37ccf0 chore(config): add shared ts, eslint and rsbuild config` in `git log`)

## Step 3: CI baseline and repository hygiene

Reads: `specs/ci/spec.md`, `design.md` D18
Branch: `step/03-ci-baseline` · Commit: `ci: add github actions for lint, typecheck, test and build`

- [x] 3.1 `.github/workflows/ci.yml`: triggers on `pull_request` and `push` to `main`, `concurrency` cancel-in-progress, read-only `permissions`, Node and pnpm from `.nvmrc` and `packageManager`, pnpm store cache
- [x] 3.2 Job `verify`: `pnpm install --frozen-lockfile`, then `lint`, `typecheck`, `test`, `build`, each failing the job on error
  - Step 2 review note: on `pull_request` events `GITHUB_SHA` is the synthetic merge commit. Export `PUBLIC_GIT_SHA` in the `verify` job from the PR head (`github.event.pull_request.head.sha`, else `github.sha`) so build info matches a real commit. `defineMfeConfig` reads `PUBLIC_GIT_SHA` first.
- [x] 3.3 Pin third-party actions to a major version or SHA; no secrets used in this workflow
- [x] 3.4 `.github/dependabot.yml`: npm (grouped, weekly) and github-actions
- [x] 3.5 `docs/ci.md`: what CI does, how to reproduce it locally, and the exact branch protection settings for the human (require a PR, required check `verify`, require branch up to date, block force pushes, no direct pushes to `main`)
- [-] 3.6 Add a CI badge placeholder to the README
  - Skipped on purpose at the human's request: the README gets no badge until there is real functionality (Step 23).
  - Also at the human's request, `.github/pull_request_template.md` was deleted and the "Pull request template" requirement was removed from `specs/ci/spec.md`. The agent prints the PR text in each Step Report instead.
  - Step 3 decision: added `format:check` (`prettier --check .`) and a `Format check` step in `verify`. `docs/stack-verification.md` was formatted first.
  - Step 1 review note: there is no non-mutating format check (only `format` = `prettier --write .`). Decide whether to add `format:check` (`prettier --check .`) to `package.json` and the `verify` job. If yes, first format `docs/stack-verification.md`, which `prettier --check` currently flags.
- [x] Verify: workflow YAML parses (and passes `actionlint` if it is available); the same commands pass locally
  - Prettier parsed both YAML files (`format:check` ok). `actionlint` is not installed, so it was not run. Local commands all pass.
- [ ] Verify (human, after pushing the branch): the PR shows a green `verify` check. Then do H2
- [x] Report presented
- [x] Committed by human (`8705b34 ci: add github actions for lint, typecheck, test and build` in `git log`)

## Step 4: Contracts package

Reads: `specs/contracts/spec.md`, `design.md` sections 3.7, 3.3, D8, D9
Branch: `step/04-contracts` · Commit: `feat(contracts): add zod event schemas, typed emit/on and remote module types`

- [x] 4.1 `packages/contracts` (`@mp/contracts`) with Zod schemas for all events in design 3.7 (include the optional `session:*` events)
- [x] 4.2 Envelope `{ v, ...payload }`, `emit`, `on`, `configureContracts({ onInvalid })`, inferred TypeScript types
- [x] 4.3 `remotes.ts` with exposed-module types (design 3.3), shared `Product` and `CartItem` schemas
- [x] 4.4 `@mp/contracts/react` subpath with `useEvent` (React as a peer dependency)
- [x] 4.5 Vitest tests: valid and invalid payloads per event; `emit` throws in development and reports in production mode; `on` drops invalid events and calls `onInvalid`; unsubscribe; unknown `v`
  - Step 1 review note: `turbo.json` has `^build` only for `build` (it was removed from `lint`, `typecheck` and `test` on purpose). If consumers of `@mp/contracts` need built `dist/` or declarations for `typecheck` or `test`, add `dependsOn: ["^build"]` back for those tasks and say so in the report.
  - Step 4 result: not needed. `@mp/contracts` is an internal source package (no build step, like `@mp/config`), so consumers typecheck and test against `src/` directly. `turbo.json` is unchanged and `pnpm build` runs no task for the package.
- [x] Verify: `pnpm --filter @mp/contracts test` passes; the package has no dependency on Sentry and none on React except the optional subpath
  - Verified: no `sentry` string in the package. `react` and `msw` are optional peer dependencies, used only by the subpaths `@mp/contracts/remotes` (type imports, erased at build) and `@mp/contracts/react`. The root entry imports neither. Revision 2: `remotes.ts` moved out of the root entry into the `./remotes` subpath (review finding), so an app without `msw` can still typecheck against the root.
- [x] Verify: `pnpm lint`, `typecheck`, `test`, `build` pass (CI-equivalent)
- [x] Report presented
- [x] Committed by human (`5037e23 feat(contracts): add zod event schemas, typed emit/on and remote module types` in `git log`)

## Step 5: UI package

Reads: `design.md` D16, 6.6, 6.8
Branch: `step/05-ui` · Commit: `feat(ui): add design tokens and base components`

- [x] 5.1 `packages/ui` (`@mp/ui`) as an internal source package; `tokens.css` with `--mp-*` variables and a separate minimal reset
- [x] 5.2 Components with CSS Modules: `Button` (variants, loading), `Card`, `Badge`, `Skeleton`, `Spinner`, `Container`, `VisuallyHidden`, `Price`, `Rating`, `QuantityStepper`, `ToastView`
- [x] 5.3 Export `uiVersion` from package.json for build info
- [x] 5.4 Tests for `Price` (integer cents, `Intl`) and `QuantityStepper` (keyboard and bounds 1 to 10)
  - Step 5 note: `QuantityStepper` follows the ARIA spinbutton pattern (focus the value, Arrow Up/Down, Home, End); its +/- buttons are `tabIndex=-1` so keyboard users get one tab stop. Extra tests cover `Button`, `ToastView`, `Rating` and `uiVersion`. The ui specs have no `#### Scenario` blocks for these components, so there is no scenario-to-test mapping; the shell Toast host scenarios are covered in Steps 6 and 15.
- [x] Verify: components are typed, accessible and use only tokens; `pnpm --filter @mp/ui test` passes
  - Verified: `tsc --noEmit` passes, a grep finds no hex/rgb/hsl color in any component CSS Module, and 21 tests pass. Not checked in a real browser: no app consumes `@mp/ui` yet (first use in Step 6), so visual rendering and color contrast were not looked at.
- [x] Verify: CI-equivalent commands pass
- [x] Report presented
- [x] Committed by human (`8c600f9 feat(ui): add design tokens and base components` in `git log`)

## Step 6: Shell skeleton

Reads: `specs/shell/spec.md`, `design.md` 3.4, 3.5, 6.1, section 7 (gotchas)
Branch: `step/06-shell-skeleton` · Commit: `feat(shell): add host app with layout, routing and toast host`
Plan mode: yes

- [x] 6.1 `apps/shell`: Rsbuild + React + TypeScript, async bootstrap (`index.ts` imports `./bootstrap`), Module Federation host config with `shared` as in design 6.1 and no static remotes
  - Step 0 note: React Router 8. Import `RouterProvider` from `react-router/dom` and `createBrowserRouter` from `react-router` (design.md section 7, item 14). Do not mix development and production builds of the shell and a remote when testing (item 12).
- [x] 6.2 Layout: skip link, header slot placeholder, `main`, footer, toast host (subscribes to `ui:toast`, renders `ToastView`)
- [x] 6.3 `createBrowserRouter`: `/` redirect to `/catalog`, placeholder pages for `/catalog/*`, `/cart/*`, `/about`, Not Found; SPA history fallback; dev port 3000
- [x] 6.4 `public/remotes.json` with local manifest URLs (not used yet); `configureContracts` with a console-warning `onInvalid`
- [ ] Verify: dev server works, routes work, a toast fired from the console (`window.dispatchEvent(new CustomEvent('mp:ui:toast', { detail: { v: 1, kind: 'info', message: 'hi' } }))`) is shown
  - Done by the agent: dev server on :3000 answers 200 `text/html` for `/`, `/catalog`, `/catalog/42`, `/cart/checkout`, `/about` and an unknown path (history fallback), serves `/remotes.json`, and sends CORS for an allowed origin. Routes and the toast are covered by Testing Library tests (memory router, `mp:ui:toast` event, fake timers).
  - Reported by the human in a real browser: `/catalog/42` shows the Catalog placeholder (expected, `catalog/*` is a splat) and `/does-not-exist` shows Not Found.
  - Still open (human, manual): the toast fired from the console appears and disappears, and the browser console has no errors. The agent could not check these (the Chrome extension was not connected). Tick after checking.
- [x] Verify: `pnpm build` produces `dist` with `mf-manifest.json`; CI-equivalent commands pass
  - `pnpm lint`, `typecheck`, `test`, `build` and `format:check` pass. `apps/shell/dist` holds `index.html`, `mf-manifest.json`, `mf-stats.json` and `remotes.json`.
- [x] Report presented
- [x] Committed by human (`d4a14a2 feat(shell): add host app with layout, routing and toast host` in `git log`)

## Step 7: Header remote and first federation

Reads: `specs/header/spec.md`, `specs/shell/spec.md`, `design.md` 3.3, 3.4, D7
Branch: `step/07-header-remote` · Commit: `feat: add header remote and runtime remote loading in shell`
Plan mode: yes

- [x] 7.1 `apps/header` as a Module Federation remote exposing `./Header`; port 3001; CORS on; standalone entry with a memory router
- [x] 7.2 Header UI: logo, nav with active state, search writing `q` to the URL, cart badge listening to `cart:updated` and emitting `cart:snapshot-request` on mount
- [x] 7.3 Shell: runtime registry loader reading `/remotes.json`, runtime `init` or `registerRemotes`, typed `loadRemoteModule` helper using `@mp/contracts` remote types
- [x] 7.4 Shell: first `RemoteBoundary` (Suspense fallback plus error boundary with Retry); mount the header in the layout
  - Verified by unit tests only (the layout test uses a fake loader). That the real header loads from `remotes.json` and shares `react` and `react-router` with the shell has not been seen in a browser; see the open manual verify item below. The same applies to the CORS part of 7.1 (checked with curl only).
- [ ] Verify: shell plus header run together and the header appears; stopping the header shows an error state in the header slot while the rest renders; the header also runs alone
  - Done by the agent: both dev servers start; the header manifest on :3001 lists `Header` and sends CORS for `http://localhost:3000`; the standalone page on :3001 and the shell routes on :3000 answer 200. Covered by tests: the header in a memory router, the standalone page, and `RemoteBoundary` load error, Retry and recovery. Still open (human, manual, the Chrome extension was not connected): shell and header together show the header; stopping the header shows the logo fallback with "Retry header" while the page keeps rendering; the header page on :3001 works in a real browser.
- [x] Verify: CI-equivalent commands pass
  - `pnpm lint`, `typecheck`, `test`, `build` and `format:check` pass. `lint:boundaries-check` and `e2e` do not exist yet.
- [x] Report presented
- [x] Committed by human (`1e0db81 feat(header,shell): add header remote and runtime remote loading` in `git log`)

## Step 8: Enforce boundaries

Reads: `design.md` 6.2, D12
Branch: `step/08-boundaries` · Commit: `chore(lint): enforce module boundaries between apps and packages`

- [x] 8.1 Configure `eslint-plugin-boundaries` (flat config): element types `shell`, `remote` apps, `package-config`, `package-contracts`, `package-ui`
  - Step 0 note: boundaries 7 needs the `import/resolver` node setting with TypeScript extensions and uses the `boundaries/dependencies` rule (design.md section 7, item 16).
- [x] 8.2 Rules: apps do not import other apps; remotes do not import remote specifiers (`header/*`, `catalog/*`, `cart/*`) other than their own; packages do not import apps
  - Added `no-restricted-syntax` selectors for dynamic `import('cart/Routes')`, which `no-restricted-imports` does not see (found by a fixture).
  - Review round 1: the `files` globs were relative to each workspace config and matched nothing in real lint. They now use an absolute `basePath`. The check now lints fixtures with the real `baseConfig`, and workspace-name rules also cover dynamic imports and upward package imports.
  - Step 0 note: keep `no-restricted-imports` for app package names next to boundaries, and add a fixture that imports an app by its workspace name (`@mp/catalog`). Boundaries alone does not catch it.
- [x] 8.3 `docs/boundaries.md` with the rules and an example violation
- [x] 8.4 Fixture files that violate each rule (excluded from normal lint) and `pnpm lint:boundaries-check` that asserts ESLint reports errors for them
- [x] 8.5 Add `lint:boundaries-check` to the CI `verify` job
- [x] Verify: `pnpm lint` passes on real code; `pnpm lint:boundaries-check` passes (rules fire on fixtures)
- [x] Verify: CI-equivalent commands pass
  - `pnpm format:check`, `lint`, `typecheck`, `test`, `build` and `lint:boundaries-check` pass. `e2e` does not exist yet.
- [x] Report presented
- [x] Committed by human (`d8a6bf4 chore(lint): enforce module boundaries between apps and packages` in `git log`)

## Step 9: Catalog remote scaffold and mock API

Reads: `specs/catalog/spec.md`, `specs/mock-api/spec.md`, `design.md` 6.3, 6.4, D13
Branch: `step/09-catalog-scaffold` · Commit: `feat(catalog): add catalog remote with mocked products api`

- [x] 9.1 `apps/catalog` remote exposing `./Routes` and `./mocks`; port 3002; standalone entry with its own MSW worker and memory router
- [x] 9.2 Seed data (24 products, 4 categories, deterministic placeholder images) and MSW handlers for `GET /api/products`, `/api/products/:id`, `/api/categories` with filtering, sorting, pagination and the `mp:mock` switch
- [x] 9.3 Own `QueryClient` and provider inside `./Routes`; API client with Zod parsing of responses
- [x] 9.4 Shell: start MSW before render when `PUBLIC_ENABLE_MOCKS` is true, load `./mocks` from each remote, register handlers; add `mockServiceWorker.js` to the shell `public`; `msw` as a shared singleton
  - MSW 3 renamed `onUnhandledRequest` to `onUnhandledFrame` (`worker.start` option). Remotes that do not answer within 5 s are skipped.
- [x] 9.5 Shell route `/catalog/*` renders `catalog/Routes` through `RemoteBoundary` (a temporary list of titles is enough)
- [x] 9.6 Unit tests for handler filtering, sorting, pagination and the API client
- [x] 9.7 Re-check D13 with the real handlers: test `msw` not shared (remove it from `shared` in the shell and catalog) and record the decision (keep or drop `msw` from shared) in the design.md Decision log
  - Result: `msw` works shared and not shared (production builds in Chrome). Kept shared, see the Decision log entry of 2026-12-14.
- [x] Verify: `/catalog` in the shell shows titles from the mocked API; the catalog runs alone on port 3002
- [x] Verify: CI-equivalent commands pass
- [x] Report presented
- [x] Committed by human (`af3c08b feat(catalog): add catalog remote with mocked products api` in `git log`)

## Step 10: Catalog list

Reads: `specs/catalog/spec.md`
Branch: `step/10-catalog-list` · Commit: `feat(catalog): add product list with url-driven filters, sorting and pagination`

- [x] 10.1 Grid UI with cards, category chips with counts, sort select, pagination controls, results header
- [x] 10.2 Filters and page in URL params (`q`, `category`, `sort`, `page`); a filter change resets `page`; back and forward work
- [x] 10.3 Query keys include all params; pagination keeps previous data
- [x] 10.4 Loading skeletons, empty state with "Clear filters", error state with Retry (works with `mp:mock=error`)
- [x] 10.5 Tests with Testing Library and `msw/node`: URL filtering, empty state, error state
- [x] Verify: every list state in the spec works and has at least one test
  - Checked by hand in Chrome on the standalone catalog (grid, category chip, Clear filters). Skeleton, empty, error and pagination states are covered by tests only. Not run by hand: the shell on :3000.
- [x] Verify: CI-equivalent commands pass
  - `lint`, `typecheck`, `test`, `build`, `lint:boundaries-check` run locally.
  - Card "Add to cart" button and the title link to the detail page are not part of this step (11.1, 11.2).
- [x] Report presented
- [x] Committed by human (`2faad08 feat(catalog): add product list with url-driven filters, sorting and pagination` in `git log`)

## Step 11: Product detail and add-to-cart events

Reads: `specs/catalog/spec.md`, `specs/contracts/spec.md`
Branch: `step/11-product-detail` · Commit: `feat(catalog): add product details and cart:add events`

- [x] 11.1 `/catalog/:productId`: image, description, price, stock, quantity selector 1 to 10, "Add to cart" (disabled at stock 0), "Back to results" keeping params, 404 state
- [x] 11.2 "Add to cart" (also on list cards, quantity 1) calls `emit('cart:add', ...)` then `emit('ui:toast', ...)`
- [x] 11.3 Tests: correct payloads, disabled state, 404
- [ ] Verify: clicking "Add to cart" shows a toast in the shell and the event is observable on `window`; the catalog imports nothing cart-related
  - Not ticked: the event payloads and order are covered by tests, and no catalog file imports anything from the cart (grep). I did not run the shell with the catalog in a browser to see the toast.
- [x] Verify: CI-equivalent commands pass
  - `lint`, `typecheck`, `test`, `build`, `lint:boundaries-check` run locally.
- [x] Report presented
- [x] Committed by human (`2e227e9 feat(catalog): add product details and cart:add events` in `git log`)

## Step 12: Cart service (headless remote)

Reads: `specs/cart/spec.md`, `design.md` D10, D11
Branch: `step/12-cart-service` · Commit: `feat(cart): add headless cart service with zustand store and event bridge`

- [x] 12.1 `apps/cart` remote exposing `./Routes` (placeholder), `./CartService`, `./mocks` (empty); port 3003; standalone entry
- [x] 12.2 Zustand store with `persist` (`mp:cart:v1`): add (increment, clamp 10), setQuantity, remove, clear; selectors for totals and the shipping rule
- [x] 12.3 `CartService.init()`: subscribes to `cart:add`, `cart:remove`, `cart:snapshot-request`; emits `cart:updated` after each change and on request; syncs across tabs via `storage`; returns dispose
- [x] 12.4 Shell: load `cart/CartService` and `init()` it before rendering routes; continue without it (with a toast) if it is down
- [x] 12.5 Vitest: store logic (add, increment, clamp, remove, totals, free shipping at exactly 10000 and below), service (events in and out, invalid events ignored and reported, snapshot reply, dispose)
- [ ] Verify: with all apps running, adding from the catalog updates the header badge; reload keeps it; two tabs stay in sync
  - Not ticked: I did not drive the shell in a browser. Covered by tests instead: service events in and out, persistence, `storage` rehydrate between two stores. By curl: `pnpm dev` served the cart manifest on :3003 exposing `./Routes`, `./CartService`, `./mocks`, and the shell on :3000 answered 200.
- [x] Verify: CI-equivalent commands pass
  - `lint`, `typecheck`, `test`, `build`, `lint:boundaries-check`, `format:check` run locally.
- [x] Report presented
- [x] Committed by human

## Step 13: Cart page

Reads: `specs/cart/spec.md`
Branch: `step/13-cart-page` · Commit: `feat(cart): add cart page with line items and order summary`

- [x] 13.1 `/cart`: line items, stepper, remove, clear, summary (subtotal, shipping, total, free-shipping hint), empty state, Checkout button
  - The Checkout button navigates to `/cart/checkout`, which shows "Page not found" until Step 14.
- [x] 13.2 UI reads the store directly (not through events)
- [x] 13.3 Component tests: totals and shipping messages, stepper bounds, empty state, remove
- [ ] Verify: the cart page reflects what was added in the catalog and survives reload; money is integer cents formatted by `Price`
  - Not ticked: I did not drive the shell in a browser. Covered by tests: lines and totals from the store, a line added after render appears, persistence is covered by the Step 12 store tests; money goes through `Price` only.
- [x] Verify: CI-equivalent commands pass
  - `lint`, `typecheck`, `test`, `build`, `lint:boundaries-check`, `format:check` run locally.
- [x] Report presented
- [x] Committed by human (`4c49095 feat(cart): add cart page with line items and order summary` in `git log`)

## Step 14: Checkout

Reads: `specs/cart/spec.md`, `specs/mock-api/spec.md`
Branch: `step/14-checkout` · Commit: `feat(cart): add checkout form and order confirmation`

- [x] 14.1 `/cart/checkout`: name, email, address validated by Zod, accessible errors, submit disabled while pending; redirect to `/cart` when empty
- [x] 14.2 `./mocks` of cart: `POST /api/orders` (201 or 422) honoring `mp:mock`
- [x] 14.3 On success: clear the cart, navigate to `/cart/confirmation/:orderId`, emit a success toast; confirmation page handles reload gracefully
- [x] 14.4 Tests: validation errors, success path, API 422 and 500
- [ ] Verify: the full flow works (catalog, add, cart, checkout, confirmation, empty cart, badge hidden)
  - Not ticked: I did not drive the shell in a browser. Covered by tests: validation, success (cart cleared, toast, confirmation with id and total), 422, 500 with Retry, empty-cart redirect, reload. The badge being hidden relies on the Step 12 `cart:updated` bridge and is not asserted here.
- [x] Verify: CI-equivalent commands pass
  - `lint`, `typecheck`, `test`, `build`, `lint:boundaries-check`, `format:check` run locally.
- [x] Report presented
- [x] Committed by human (`3bbec09 feat(cart): add checkout form and order confirmation` in `git log`)

## Step 15: Header and shell polish

Reads: `specs/header/spec.md`, `specs/shell/spec.md`
Branch: `step/15-polish` · Commit: `feat(header,shell): polish search, cart badge, toasts and focus handling`

- [x] 15.1 Header search pre-filled from `q`, submit navigates with other params removed
- [x] 15.2 Badge `99+` above 99, accessible label, active nav state for nested routes
- [x] 15.3 Toast stacking limit 3, click to dismiss, pause on hover; focus moves to the main heading on route change
- [x] 15.4 Tests for the header (search navigation, badge states) and the toast host
- [ ] Verify: keyboard-only navigation works across header, catalog, cart and checkout; no console warnings
  - Not ticked: I did not drive the apps in a browser. Focus move, skip link, toast hover/click and header behavior are covered by tests.
- [x] Verify: CI-equivalent commands pass
  - `lint`, `typecheck`, `test`, `build`, `lint:boundaries-check`, `format:check` run locally.
- [x] Report presented
- [x] Committed by human (`d84aaf8 feat(header,shell): polish search, cart badge, toasts and focus handling` in `git log`)

## Step 16: Resilience

Reads: `specs/shell/spec.md` (Remote isolation)
Branch: `step/16-resilience` · Commit: `feat(shell): add resilient remote boundaries with fallbacks and retry`

- [x] 16.1 Harden `RemoteBoundary`: per-remote fallback UIs, retry with limited exponential backoff, load errors vs render errors, rest of the layout stays alive
- [x] 16.2 Use the Module Federation runtime error hook (`errorLoadRemote`) for load failures if available; otherwise handle in the boundary
  - Decided not to use the hook: it returns a fallback module, which hides the failure from the boundary (no Retry, no load versus render distinction, no Sentry tags in Step 17). Load failures are handled in the boundary. See `docs/resilience.md`.
- [x] 16.3 Assert the exposed module shape and treat a mismatch as a load error
- [x] 16.4 `docs/resilience.md`: how to stop a remote and what to expect
- [x] 16.5 Tests for `RemoteBoundary` (load error, render error, retry, fallback)
- [ ] Verify: stopping each remote in dev leaves the others usable with a clear fallback; Retry recovers once the remote is back
  - Not ticked: I did not stop remotes in a browser. Covered by tests: load error, render error, backoff, Retry recovery, invalid module shape. Steps in `docs/resilience.md` for the human.
- [x] Verify: CI-equivalent commands pass
  - `format:check`, `lint`, `typecheck`, `test`, `build`, `lint:boundaries-check` run locally.
- [x] Report presented
- [x] Committed by human (`9902573 feat(shell): add resilient remote boundaries with fallbacks and retry` in `git log`)

## Step 17: Observability with Sentry

Reads: `design.md` 6.5, D14
Branch: `step/17-sentry` · Commit: `feat: add sentry with per-remote tagging and source map upload scripts`
Plan mode: yes

- [x] 17.1 Shell: single `Sentry.init` driven by env vars (no-op without `PUBLIC_SENTRY_DSN`), release `shell@<version>`, low trace sample rate, PII scrubbing in `beforeSend`
  - `apps/shell/src/observability/sentry.ts`. Docs deviation: `@sentry/react` 11 has no `sendDefaultPii`; `dataCollection` collects everything when unset, so it is set explicitly. See ADR 0005.
- [x] 17.2 `RemoteBoundary` captures with tags `remote`, `remote_version` (from `meta.json`, cached), `module`; contract violations become breadcrumbs
  - `remote_version` is `unknown` until Step 18 writes `meta.json`.
- [x] 17.3 Debug section on `/about` (only when `PUBLIC_ENABLE_DEBUG=true`) with a `./DebugCrash` component exposed by each remote
- [x] 17.4 `scripts/sentry-upload.mjs`: per app `sentry-cli sourcemaps inject` and `upload` with env vars only; enable source maps in production builds
- [x] 17.5 `docs/adr/0005-sentry-in-federated-apps.md`
- [ ] 17.6 Carried over from Step 0 (item 0.2): run `sentry-cli sourcemaps inject` on a built app first and confirm debug IDs appear in the JS files, then run `upload` with a real token (H3). Record the result in the ADR
  - Not ticked: the real token is unproven. Earlier note: `inject` ran on a real build (with `PUBLIC_SOURCE_MAPS=true`) and debug IDs appear in the JS files and maps.
  - 2026-12-16 (human, production builds, each remote built with its own `PUBLIC_ASSET_PREFIX`): `upload` succeeded for all four apps and a crash from `/about` shows readable frames (`src/exposes/debug-crash.tsx:6:13`) with `remote=catalog` and `remote_version=0.0.0`. But `sentry-cli` used the human's stored login, not `SENTRY_AUTH_TOKEN`, so the CI path is untested. Recorded in the ADR.
  - To finish: `PUBLIC_SOURCE_MAPS=true` build of the four apps, then `SENTRY_FORCE_ENV_TOKEN=1 pnpm sentry:upload`. Then tick this item.
- [x] Verify: without a DSN nothing is sent and nothing breaks; with a DSN (H3), a crash in the catalog debug component produces an event tagged `remote=catalog` (state clearly if you could not check this)
  - With a DSN: the human ran `pnpm dev` with `PUBLIC_ENABLE_DEBUG=true` and clicked the three crash buttons. `sentry issue events` showed three events tagged `remote=catalog|header|cart`, `module=<remote>/DebugCrash`, `error_kind=render`, `remote_version=unknown` (no `meta.json` before Step 18).
  - Without a DSN: covered by a unit test (`sentry.test.ts`: `Sentry.init` is not called), not checked in a browser.
- [x] Verify: no token or DSN is committed; CI-equivalent commands pass
  - `format:check`, `lint`, `typecheck`, `test`, `build`, `lint:boundaries-check` run locally; `git diff` has no token or DSN.
- [x] Report presented
- [x] Committed by human (`514f174 feat: add sentry with per-remote tagging and source map upload scripts` in `git log`)

## Step 18: Build info and Changesets

Reads: `specs/shell/spec.md` (Build info), `design.md` D15
Branch: `step/18-build-info-changesets` · Commit: `feat: add build metadata, about page and changesets workflow`

- [x] 18.1 `scripts/write-meta.mjs` after each build writes `dist/meta.json` (name, version, git sha, build time, `@mp/ui` and `@mp/contracts` versions)
  - Each app's `build` script is `rsbuild build && node ../../scripts/write-meta.mjs`. Test: `packages/config/src/write-meta.test.ts`.
- [x] 18.2 `/about` page: table from `remotes.json` plus each `meta.json`, with "unavailable" rows
  - `apps/shell/src/pages/build-info.ts` and `BuildInfoTable.tsx`. The shell's own `/meta.json` is the first row. Not checked in a browser, only in tests.
- [x] 18.3 Changesets for a private monorepo (versioning private packages without publishing), all apps and packages included, first changeset, scripts `changeset` and `version-packages`
  - `@changesets/cli` 3.2.0 (pinned in `docs/stack-verification.md`), config written by hand, first changeset `.changeset/build-info-meta.md`.
- [x] 18.4 `PUBLIC_APP_VERSION` from each app's package.json so bumps show in `meta.json` and Sentry tags
  - `defineMfeConfig` already defined it (Step 17). `meta.json` uses the same rules, and `remote_version` in Sentry now reads that file.
- [x] 18.5 `docs/versioning.md`; add a changeset check job to CI (fails PRs that change an app or package without a changeset, except docs and CI only)
  - Job `changeset` in `ci.yml`: `pnpm changeset status --since=origin/<base>`. Not run in GitHub yet. Locally `changeset status --since=main` fails without a changeset as expected.
- [x] Verify: after `pnpm changeset version` and a rebuild, `/about` shows the new version for the changed app only
  - Run in a copy of the repo (not in this working tree): a changeset for `@mp/catalog` only, `changeset version`, rebuild. Only `apps/catalog/dist/meta.json` changed (0.0.0 to 0.1.0, new build time). The other three kept their values. The `/about` table itself was not opened in a browser. The scenario "Independent deploy is visible" is covered by `build-info.test.ts`.
- [x] Verify: CI-equivalent commands pass
  - `format:check`, `lint`, `typecheck`, `test`, `build`, `lint:boundaries-check` run locally.
- [x] Report presented
- [x] Committed by human (`9a1e1a6 feat: add build metadata, about page and changesets workflow` in `git log`)

## Step 19: State-sharing experiment (temporary branch)

Reads: `design.md` D8, D10, 6.3
Branch: human creates `experiment/shared-state` first, then `step/19-state-adr` for the docs · Commit: `docs: add ADR on state sharing between micro-frontends`

- [x] 19.1 (human) create and switch to branch `experiment/shared-state` before the agent starts
  - Exception for this run: the human allowed the agent to create the branch (`git switch -c experiment/shared-state` from `main`).
- [x] 19.2 Implement variant 1 on the experiment branch: share `@tanstack/react-query` and `zustand` as singletons, one `QueryClient` from the shell, the cart store exposed through a shared module for the badge
  - Done on `experiment/shared-state` (commit `50f2bb4`). `lint`, `typecheck`, `test`, `build`, `format:check` and `lint:boundaries-check` passed there. The store reaches the header through `globalThis.__mpCartStore`, set by the shell after it loads `cart/CartStore`.
- [x] 19.3 Measure both variants: total gzipped JS on the catalog page, duplicated library bytes, request count, behavior when Query versions differ, how many places change when the cart store shape changes, independence of test and deploy
  - Measured in headless Chromium on production builds (ports 4000-4003). Scripts and raw results are in `experiments/step-19/` on the experiment branch. The key numbers are also in the ADR appendix. Evidence for 19.2 and 19.3: commit `50f2bb4` on `experiment/shared-state`. "Query versions differ" was reasoned from the Module Federation docs, not run.
- [x] 19.4 (human) keep the experiment branch pushed, do not merge; switch back to `main` and create `step/19-state-adr`
  - Done by the human (commit `50f2bb4`, branch pushed per the human).
- [x] 19.5 On `main` only: write `docs/adr/0003-state-sharing-between-remotes.md` with a table of real numbers and a decision (events and per-remote state, and when shared state would be chosen)
  - `docs/adr/0003-state-sharing-between-remotes.md`. Decision: keep D10.
- [x] Verify: the ADR contains measured numbers and a clear decision; `main` has no experiment code
  - Checked: no `experiments/` folder and no `__mpCartStore` or `cart/CartStore` in the working tree of this branch (see the report).
- [x] Report presented
- [x] Committed by human (`5dd451d docs: add ADR on state sharing between micro-frontends` in `git log`)

## Step 20: End-to-end tests

Reads: all specs (scenarios become tests), `specs/ci/spec.md`
Branch: `step/20-e2e` · Commit: `test(e2e): add playwright flows for browsing, cart, checkout and failures`

- [x] 20.1 `e2e/` with Playwright (Chromium only); `webServer` starts production builds of all four apps on fixed ports with mocks enabled; script `pnpm e2e`; HTML report gitignored
  - New workspace package `e2e/` (`@mp/e2e`, Playwright 1.66.0, Chromium). `pnpm e2e:build` builds the apps into `e2e/.build/`, `pnpm e2e` serves them on 3000 to 3003 (plus 3012, 3021, 3022) with `e2e/scripts/serve.mjs` and runs the tests. The HTML report is gitignored (`playwright-report/`).
- [x] 20.2 Spec: home redirects to the catalog and 12 items render
  - `e2e/tests/browse.spec.ts` (root redirect, first page, counts).
- [x] 20.3 Spec: header search filters the list and the URL contains `q`
  - `browse.spec.ts` (header search, prefill).
- [x] 20.4 Spec: category and sort update the URL and results; the Back button restores state
  - `browse.spec.ts` (shareable link, filter resets page, Back button, empty results).
- [x] 20.5 Spec: add to cart from list and detail updates the badge
  - `cart.spec.ts` (list, detail with quantity, badge label, toast, `mp:cart:add` event on `window`).
- [x] 20.6 Spec: cart quantity, remove, free-shipping message, reload keeps the cart
  - `cart.spec.ts` (quantity stepper, remove, clear, free shipping, reload, two tabs) and `checkout.spec.ts`.
- [x] 20.7 Spec: checkout validation, success, cart cleared, badge hidden
  - `checkout.spec.ts` (validation, API failure with Retry, success, empty cart redirect, confirmation after reload).
- [x] 20.8 Spec: resilience, block the catalog manifest with `page.route`; shell and header still work; fallback and Retry recover after unblocking
  - `resilience.spec.ts`. Deviation: not `page.route`. The MSW service worker answers the page's requests and Playwright does not route them (probed: `request` events fire, `page.route` never runs). A "switch" server (`serve.mjs --switch`, ports 3021 and 3022) serves the same build and answers 503 while down; the test points `remotes.json` at it. Header-down is covered too.
- [x] 20.9 Spec: contract violation, dispatch an invalid `mp:cart:add` from `page.evaluate`; cart unchanged and no crash
  - `contracts.spec.ts` (negative, float and zero quantity payloads, version mismatch, a valid event afterwards).
- [x] 20.10 Spec: independent deploy simulation, serve a modified `remotes.json` pointing the catalog to a second build; `/about` shows the new catalog version and unchanged shell build
  - `independent-deploy.spec.ts`. A second catalog build (version 9.9.9, port 3012) and a `remotes.json` rewrite with `context.route`. Only the catalog row changes.
- [x] 20.11 Add the `e2e` job to CI (build, run, upload the report on failure) and mention it in `docs/ci.md` as a new required check
  - Job `e2e` in `ci.yml` (Chromium install, `pnpm e2e:build`, `pnpm e2e`, `actions/upload-artifact@v7` on failure). `docs/ci.md` has a section and the required-check list. Not run on GitHub yet.
- [x] Verify: `pnpm e2e` passes locally from a clean build; CI-equivalent commands pass
  - `pnpm e2e:build` then `pnpm e2e`: 37 passed. Three repeats with CI settings (`CI=1`, 2 workers): 111 of 111 passed. `format:check`, `lint`, `typecheck`, `test`, `build` and `lint:boundaries-check` pass.
- [x] Report presented
- [x] Committed by human (`fe9bb2d test(e2e): add playwright flows for browsing, cart, checkout and failures` in `git log`; the human still adds `e2e` to the required checks)

## Step 21: Deployment and independent deploys

Reads: `design.md` 6.1 (caching, CORS), D18; `docs/ci.md`
Branch: `step/21-deployment` · Commit: `chore(deploy): add cloudflare pages config and deployment guide`
Plan mode: yes

- [x] 21.1 `public/_headers` in each remote: `Access-Control-Allow-Origin: *`, long immutable cache for hashed assets, `no-cache` for `mf-manifest.json` and `meta.json`
  - `apps/{header,catalog,cart}/public/_headers` (the header app got a new `public/`). `no-cache` is set per exact path, also on `mf-stats.json`, `/` and `/index.html`, never on `/*`: Pages joins the values of all matching rules, which would merge with `immutable`.
- [x] 21.2 Shell: `_headers` with `no-cache` for `remotes.json` and `index.html`; `_redirects` with `/* /index.html 200`
  - Deviation (code review): no `_redirects`. Pages falls back to `index.html` with 200 for unknown paths when there is no top-level `404.html` (Cloudflare docs, Serving Pages), and a `_redirects` catch-all would also answer missing `/static/*` files with HTML under the `immutable` rule. Each app has `public/static/404.html` so a missing hashed file gets a real 404. The fallback is not testable locally without Pages.
- [x] 21.3 Production `remotes.json` pointing to the deployed manifest URLs, selected by environment (not baked into the shell build)
  - Step 0 note: each remote's production build must set `PUBLIC_ASSET_PREFIX` (its own deployed URL), otherwise the manifest `publicPath` is relative and the shell cannot load it (design.md section 7, item 11). Documented as required in `docs/deployment.md`.
  - `scripts/write-remotes.mjs`, run by the shell `build` script after `write-meta`: with `REMOTE_HEADER_URL`, `REMOTE_CATALOG_URL` and `REMOTE_CART_URL` set it writes `dist/remotes.json`; with none set it keeps the development file; with some set it fails. `REMOTE_*_URL` added to the Turborepo `build` env list.
- [x] 21.4 Build commands and output directories per app documented; env vars (`PUBLIC_ENABLE_MOCKS=true`, Sentry vars) documented, no tokens committed
- [x] 21.5 `docs/deployment.md`: how to create the four projects (H4), how to verify independence (change the catalog, only the catalog redeploys, reload the shell and see the change), how to roll back one remote
- [x] Verify: production builds run locally with the production `remotes.json` pointed at local preview servers; CI-equivalent commands pass
  - Four production builds with `PUBLIC_ASSET_PREFIX` on ports 4001 to 4003 and `REMOTE_*_URL` for the shell, served on 4000 to 4003 by a throwaway server that applies the real `_headers` (not committed; it also served `index.html` for unknown paths, which Pages does by default). Headless Chromium: `/` redirected to `/catalog`, 12 products, header rendered, `/about` listed all four apps, no console errors. `format:check`, `lint`, `typecheck`, `test`, `build`, `lint:boundaries-check`, `e2e:build` and `e2e` (37 passed) pass.
- [x] Verify (human, after deploy): redeploying one remote does not redeploy the others and the change is visible after a shell reload
  - Human, 2026-12-16: the comment-only catalog change (`50f23f0`) deployed only `mp-catalog`. `/about` showed a new SHA and build time for the catalog row only (`meta.json` of shell, header and cart stayed at `3cd9066`). Rolling `mp-catalog` back to the `3cd9066` deployment restored the old row; the shell and the other remotes were untouched. Agent check of the live site: `/` redirects to `/catalog` with 12 products, `/about` lists four apps, `/cart` opens by direct link, a missing `/static/...` file answers 404, no console errors.
- [x] Report presented
- [x] Committed by human (`3cd9066 chore(deploy): add cloudflare pages config and deployment guide` in `git log`)

## Step 22 (optional): Session stub

Reads: `specs/header/spec.md` (Session control), `design.md` 3.7
Branch: `step/22-session-stub` · Commit: `feat: add session events between shell, header and cart`

- [x] 22.1 Shell handles `session:login-request` by setting a demo user (memory plus `sessionStorage`) and emits `session:changed`; emits current state at startup and on request
  - `apps/shell/src/session/session-service.ts`, started in `bootstrap.tsx`. Decision (human, 2026-12-16): two extra events, `session:logout-request` and `session:snapshot-request`, because 3.7 had no sign-out and a late header would miss the startup state. Recorded in the design.md Decision log; contracts have the schemas and tests.
- [x] 22.2 Header shows "Sign in" or the user name with "Sign out", driven only by events
  - `apps/header/src/SessionControl.tsx`.
- [x] 22.3 Checkout pre-fills the name when a user exists (cart listens to `session:changed`)
  - `apps/cart/src/checkout/use-session-name.ts`. Only the name is pre-filled, and a name the shopper edited is never replaced.
- [x] 22.4 Tests for event handling in header and shell
  - `session-service.test.ts` (shell), `Header.test.tsx` (header), `CheckoutPage.test.tsx` (cart), `schemas.test.ts` (contracts) and `e2e/tests/session.spec.ts`.
- [x] Verify: signing in changes the header and pre-fills checkout; nothing imports across apps; CI-equivalent commands pass
  - `e2e` (42 passed, 5 new session tests) covers sign in, sign out, reload and the checkout pre-fill in a real browser. `format:check`, `lint`, `typecheck`, `test`, `build` and `lint:boundaries-check` pass. The look of the header (spacing next to the search field) was not checked by eye.
- [x] Report presented
- [x] Committed by human (`671e652 feat: add session events between shell, header and cart` in `git log`)

## Step 23: Documentation and release

Reads: everything
Branch: `step/23-docs-release` · Commit: `docs: add readme, architecture notes and adrs`

- [x] 23.1 README: what and why, live demo link, screenshot or GIF, Mermaid architecture diagram and app roles, horizontal vs vertical split, how communication works (events, URL, no shared store) with a short example, boundaries and contracts, resilience and observability, independent deploys, how to run locally (ports, mocks, env vars), trade-offs and limitations (no SSR/SEO, duplicated libraries, `@mp/ui` drift, operational complexity), when NOT to use micro-frontends, why not Next.js, testing and CI, and the AI workflow used (link to `openspec/`)
  - `README.md`, with a screenshot of the live demo in `docs/img/catalog.png` (a screenshot, not a GIF). The live link is `https://mp-shell.pages.dev`. No CI badge: the README does not name the GitHub repository URL and the agent does not know it. The human can add the badge line after the first green run on `main`.
- [x] 23.2 Write remaining ADRs (0001, 0002, 0004) from the decisions in `design.md` and the Decision log; `docs/architecture.md`
  - ADR 0002 says the Next.js claims of D5 were not re-checked in Step 0 (`stack-verification.md` lists D5 as not checked).
- [x] 23.3 Final pass: remove dead code, check that every script in package.json works, run the full check suite and e2e from a clean clone
  - Dead code: `pages/Placeholder.tsx` was used only by the Not Found page and carried a stale comment. It is inlined and deleted, with a changeset (`@mp/shell` patch). No `TODO` or `FIXME` in the code. Scripts run: `dev` (earlier steps), `build`, `lint`, `typecheck`, `test`, `format:check`, `lint:boundaries-check`, `e2e:build`, `e2e`, `sentry:upload --dry-run` (after a build with `PUBLIC_SOURCE_MAPS=true`; without maps it exits 1 by design), `version-packages` (in a throwaway copy, since it edits files). `changeset` is interactive and was not run.
  - "Clean clone" was a copy of the working tree in a scratch folder (without `node_modules`, `dist` and `.env*`, no `.git`), then `pnpm install --frozen-lockfile` and the full suite: `format:check`, `lint`, `typecheck`, `test`, `build`, `lint:boundaries-check`, `e2e:build`, `e2e` (42 passed). Not a `git clone`, because nothing from this step is committed yet. The same suite then ran again in the working tree after the last code change.
- [x] 23.4 Archive note: describe in `openspec/README.md` how `changes/build-marketplace/` can move to `changes/archive/` and which specs remain as current truth
  - Section "Archiving the finished change" in `openspec/README.md`. Nothing was moved.
- [x] Verify: a new reader can understand the project from the README alone; all checks are green from a clean clone
  - Human, 2026-12-16: read the README and confirmed it is fine. Checks: all green locally on `main` and in CI for `c3df934` on `main` (a fresh checkout), plus the copy-of-working-tree run in 23.3.
- [x] Report presented
- [x] Committed by human (`38dfc18` on `step/23-docs-release`, merged to `main` as `c3df934 docs: add readme, architecture notes and adrs`; then H5: tag `v1.0.0` and create the release)

---

## Final checklist (tick at the end)

- [x] Shell, header, catalog and cart each run alone and together
  - 2026-12-16, throwaway script on the e2e production builds: header, catalog and cart each opened alone on their port and rendered with no page errors. The shell alone (no remotes) rendered with fallbacks and no page errors. All four together: `e2e` 42 of 42.
- [x] Remotes load from `remotes.json` at runtime
  - `e2e/tests/independent-deploy.spec.ts` ("Changing a remote URL") passed on `main` (42 of 42).
- [x] Only events, URL params and the shell connect the apps
  - Enforced by the boundary lint rules; `pnpm lint` and `pnpm lint:boundaries-check` passed on `main`.
- [x] `pnpm lint`, `typecheck`, `test`, `build`, `e2e` and `lint:boundaries-check` pass locally and in CI
  - Locally on `main` (plus `format:check`). In CI: `gh run list` shows the run for `c3df934` on `main` as success.
- [ ] Every pull request is checked automatically and `main` is protected
- [x] Boundary violations are caught by lint
  - `pnpm lint:boundaries-check` passed on `main`.
- [x] Killing any single remote leaves a working app with a clear fallback
  - Throwaway script, one remote not served at a time: header down shows the static bar with "Retry header" and `/catalog` works; catalog down shows "The catalog could not be loaded. Your cart and checkout still work." and `/cart` works; cart down shows "The cart could not be loaded. You can keep browsing the catalog." and `/catalog` works. No uncaught page errors, footer present in all cases. E2E (repeatable) covers the header and catalog cases with Retry. The cart-down case and the standalone runs were checked once by hand with a script that is not in the repo.
- [x] Errors in Sentry are tagged by remote and readable
  - Step 17 (three remotes tagged) and 17.6 (readable frames in a production build). The CI upload path with `SENTRY_AUTH_TOKEN` is not yet proven (see 17.6).
- [x] `/about` shows versions per remote
  - Throwaway script on the e2e builds: `/about` has one row each for shell, header, catalog and cart with version, git SHA and build time. The live `meta.json` of each app answers too. Not covered by a repeatable e2e test (`AboutPage.test.tsx` covers the page in unit tests).
- [x] One remote redeploys without touching the others
  - Human check on the live demo, recorded in Step 21 (`50f23f0` deployed only `mp-catalog`). Local proof: `e2e/tests/independent-deploy.spec.ts`.
- [x] README has the diagram, trade-offs and the live demo link
  - One Mermaid diagram, the sections "Trade-offs and limitations" and "When NOT to use micro-frontends", and the link `https://mp-shell.pages.dev` (answers 200). The human read the README and confirmed it (Step 23 Verify).
- [ ] Every decision in `design.md` is recorded and the Decision log is up to date
