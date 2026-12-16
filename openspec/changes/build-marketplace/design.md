# Design: build-marketplace

> This file explains how the system is built and **why**. Section numbers 3 to 7 are kept stable on purpose: other files refer to them (for example "design.md 6.5"). Section 2 holds the decisions and their rationale. The last section is the decision log that the agent and the human extend during the project.

## 1. Context

The product is a mini marketplace: browse products, add to cart, check out (mock). The engineering goal is to show how micro-frontend architecture works in practice: what it gives (independent deploys, team boundaries, resilience) and what it costs (duplication, version drift, operational complexity). Behavior is specified in `openspec/specs/`. The process is specified in `openspec/WORKFLOW.md`. The order of work is in `tasks.md`.

## 2. Decisions and rationale

Each decision records what was chosen, why it fits this project, what was rejected, the cost, and when to revisit it. Step 0 confirms or challenges these against current reality. The "Decision log" at the end of this file records changes made later.

### D1. Use micro-frontends at all

- **Decision:** build the marketplace as micro-frontends, with independently built and deployed apps.
- **Why:** the project shows how micro-frontend architecture works in practice: runtime composition, independent deploys, contracts, resilience and their costs. The README states clearly when micro-frontends are the wrong choice.
- **Alternatives:** a monolithic SPA with feature folders (simpler and faster, and the better choice for one team without a need for independent deploys).
- **Cost:** operational complexity, duplicated code, harder debugging.
- **Revisit when:** never for this project.

### D2. pnpm workspaces + Turborepo

- **Decision:** one monorepo, pnpm for packages, Turborepo for task orchestration and caching.
- **Why:** strict dependency isolation (no phantom dependencies), fast installs, a simple task graph, affected builds and cache, minimal configuration.
- **Alternatives:** Nx (more powerful, heavier, brings its own boundaries and generators); npm or yarn workspaces (weaker isolation); polyrepo (stronger independence, but hard to review and demo).
- **Cost:** less built-in architecture tooling than Nx, so boundaries come from ESLint (D12).
- **Revisit when:** the graph needs distributed caching or code generation at scale.

### D3. Module Federation 2.0 for runtime composition

- **Decision:** the shell loads remotes at runtime through Module Federation 2.0.
- **Why:** it is the most widely used way to compose separately deployed React apps in the browser, with shared singletons, a manifest, a runtime API and good Rspack support. It gives true independent deployment.
- **Alternatives:** build-time npm packages (not independent deploys); single-spa (orchestrator, more ceremony, aimed at mixed frameworks); Native Federation (bundler-agnostic ESM and import maps, smaller ecosystem for React/Rspack); iframes (strong isolation, poor UX and routing); Web Components (framework-agnostic, awkward for shared state); server-side composition (SSI/ESI, needs a server).
- **Cost:** configuration complexity, shared-dependency version rules, loss of build-time type generation (see D7).
- **Revisit when:** SSR or SEO becomes a requirement, or the federation tooling stops being maintained.

### D4. Rsbuild (Rspack) as the bundler

- **Decision:** Rsbuild with the Module Federation plugin.
- **Why:** first-class Module Federation support from the same ecosystem, fast builds, simple configuration with sensible defaults for React and CSS Modules.
- **Alternatives:** Webpack 5 (most proven, slow, more configuration); Vite with a federation plugin (great DX, federation is less mature); Next.js (see D5).
- **Cost:** a smaller community than Webpack or Vite; some plugins are not available.
- **Revisit when:** a required plugin is missing or federation support regresses.

### D5. No Next.js; a client-side SPA

- **Decision:** the apps are React SPAs, not Next.js.
- **Why:** the Module Federation plugin for Next.js does not support the App Router and its support is ending, and federation conflicts with how Next.js controls bundling and SSR. Using Next would force Multi-Zones (route-level composition only) and lose runtime module loading, which is the thing being demonstrated.
- **Alternatives:** Next.js Multi-Zones or `@vercel/microfrontends` (route-level composition, works with App Router, no in-page runtime composition).
- **Cost:** no SSR and no SEO; documented as a limitation in the README.
- **Revisit when:** SEO becomes a goal. Then compare server-side composition or Multi-Zones.

### D6. React Router, owned by the shell, shared as a singleton

- **Decision:** one router in the shell; remotes render inside it and use `react-router` hooks and links.
- **Why:** a single source of truth for the URL, working back and forward, and simple links between remotes. The URL is also a contract (D8).
- **Alternatives:** TanStack Router (strong typing, a less common choice for federated apps); a router per remote (conflicting history, broken back button).
- **Cost:** `react-router` must be a shared singleton, so remotes are coupled to its major version.
- **Revisit when:** remotes need to be routed independently of the shell.

### D7. Runtime remote registry (`remotes.json`)

- **Decision:** the shell has no static `remotes` in its build. It fetches `remotes.json` at startup and registers remotes with the runtime API.
- **Why:** it proves independent deploys: changing or rolling back a remote is a file edit, not a shell rebuild. Environments (local, demo) differ only in this file.
- **Alternatives:** static remote URLs baked into the build (simple and type generation works out of the box, but every URL change rebuilds the shell).
- **Cost:** no build-time generated types for remotes. Types are hand-written in `@mp/contracts` (`remotes.ts`).
- **Revisit when:** type safety drifts. Then add the federation type-generation plugin as an additional check.

### D8. Events and URL as the cross-remote contracts

- **Decision:** remotes communicate through typed `CustomEvent`s on `window` and through URL search params. There is no shared global store.
- **Why:** both are platform primitives that work regardless of module instances, keep remotes independent, and can be validated at the boundary. The URL gives shareable, back-button friendly state.
- **Alternatives:** a shared Zustand or Redux store (simple, but tight coupling and version lockstep); props only (works for parent-child, not for sibling remotes); BroadcastChannel (cross-tab, not needed within one page); a custom pub-sub library (an event bus on `window` is the same idea with fewer dependencies).
- **Cost:** events are asynchronous and loosely typed at runtime, so they need schemas (D9); late subscribers miss events, so a snapshot request pattern is used.
- **Revisit when:** event traffic grows complex enough to need a dedicated state machine or shared store (compare in Step 19).

### D9. Zod schemas with a versioned envelope

- **Decision:** every event payload has a Zod schema and a `v` version in an envelope; both emit and receive validate.
- **Why:** TypeScript types disappear at runtime, and a remote may be deployed at a different time than its consumers. Runtime validation turns contract drift into a reported, handled error instead of a mystery bug.
- **Alternatives:** TypeScript types only (no runtime safety); Valibot (smaller, less familiar); io-ts (heavier ergonomics).
- **Cost:** a small runtime dependency per remote and some boilerplate.
- **Revisit when:** bundle size per remote becomes a problem; then evaluate a smaller validator.

### D10. TanStack Query and Zustand, one per remote

- **Decision:** each remote has its own `QueryClient` and its own stores. They are not shared through Module Federation.
- **Why:** stronger isolation, independent upgrades, fewer coupling points. Server state (Query) and client state (Zustand) are different problems and use different tools.
- **Alternatives:** a shared `QueryClient` and shared stores (one cache, no duplicate requests, but remotes must agree on versions and shapes).
- **Cost:** duplicated library code and no shared cache between remotes.
- **Revisit when:** Step 19 measures both variants. The ADR records the decision with numbers.

### D11. Headless `CartService` in the cart remote

- **Decision:** the cart remote exposes UI routes and a headless service. The shell initializes the service at startup.
- **Why:** the cart badge in the header must be correct on every page, not only after visiting `/cart`. A headless module keeps the cart state inside the cart remote (its owner) without making the shell own it.
- **Alternatives:** state in the shell (the shell then knows cart rules); state in the header (wrong owner); state only while the cart route is mounted (loses data).
- **Cost:** the cart remote is loaded at startup, and the shell depends on it being present (it degrades gracefully if it is not).
- **Revisit when:** the cart becomes large enough to deserve lazy loading.

### D12. ESLint boundaries for architecture enforcement

- **Decision:** `eslint-plugin-boundaries` plus restricted-import rules, with a self-test that proves the rules fire.
- **Why:** an architecture rule that is not checked will be broken. Lint is checked on every PR in CI.
- **Alternatives:** Nx module boundaries (requires Nx); dependency-cruiser (good, another tool); TypeScript project references (build order, not rules); code review only (unreliable).
- **Cost:** configuration and the need to keep rules in step with the layout.
- **Revisit when:** the rule set outgrows what ESLint expresses well.

### D13. MSW for the API, including the deployed demo

- **Decision:** a mocked API in the browser through a service worker, in development and in the live demo.
- **Why:** realistic network behavior (latency, errors, status codes) with no backend to host. Each remote owns the handlers of its domain, which mirrors team ownership.
- **Alternatives:** json-server (needs a process); MirageJS (in-app, less realistic network); a real backend (out of scope).
- **Cost:** `msw` is kept as a shared singleton for now (Step 9 re-checks whether it is needed), and the worker belongs to the shell's origin.
- **Revisit when:** a real backend is added.

### D14. Sentry initialized once in the shell, tags per remote

- **Decision:** one `Sentry.init` in the shell. Errors are tagged with the remote name and version in `RemoteBoundary`. Source maps are uploaded per app with debug IDs.
- **Why:** multiple `init` calls in one page conflict. Tags give per-remote attribution, and debug IDs make symbolication independent of release names.
- **Alternatives:** per-remote init (conflicts); another error-tracking tool (Sentry has the best-documented source map and release workflow for this setup).
- **Cost:** the shell must know remote versions (through `meta.json`).
- **Revisit when:** remotes are embedded in other hosts that have their own Sentry setup.

### D15. Changesets for versioning

- **Decision:** Changesets in a private monorepo, versioning apps and packages and generating changelogs.
- **Why:** an explicit, reviewable record of what changed in each package, a natural fit for contract changes, and app versions feed `meta.json` and Sentry tags.
- **Alternatives:** manual versions (error-prone); semantic-release (tied to commit messages, geared to publishing); `nx release`.
- **Cost:** one extra file per change.
- **Revisit when:** packages are published to a registry.

### D16. CSS Modules + design tokens, `@mp/ui` as an internal source package

- **Decision:** CSS variables (`--mp-*`) from `@mp/ui`, CSS Modules in each component, and no build step for `@mp/ui`.
- **Why:** scoped styles without runtime cost, consistent look, simple tooling. Each remote bundles its own copy of the UI, which makes design-system version drift real and visible on the About page.
- **Alternatives:** Tailwind (utility classes, global config to coordinate); CSS-in-JS (runtime cost, SSR and singleton issues); a published package (out of scope); a federated UI remote (more coupling and a single point of failure).
- **Cost:** UI code is duplicated across remote bundles, and apps must transpile workspace sources.
- **Revisit when:** drift hurts. Then publish `@mp/ui` or federate it.

### D17. Vitest, Testing Library and Playwright

- **Decision:** unit and component tests with Vitest and Testing Library, MSW in Node for data tests, and Playwright for end-to-end flows against production builds.
- **Why:** fast, TypeScript-friendly tests that fit the Rsbuild-era tooling, and e2e tests that prove the composed system works, including failure cases.
- **Alternatives:** Jest (slower, more configuration); Cypress (strong, heavier, less parallel by default).
- **Cost:** two test layers to maintain.
- **Revisit when:** the e2e suite becomes slow enough to need sharding.

### D18. GitHub Actions for CI and Cloudflare Pages for hosting

- **Decision:** CI on GitHub Actions for every PR; four Cloudflare Pages projects, one per app.
- **Why:** free, close to the code, widely understood; Pages makes independent deployments easy to show and provides global static hosting with header control (CORS, caching).
- **Alternatives:** Vercel or Netlify (equivalent, also fine); a self-hosted CDN (more work).
- **Cost:** vendor-specific files (`_headers`, `_redirects`).
- **Revisit when:** the hosting provider changes.

### D19. A human-reviewed AI workflow; the human commits

- **Decision:** an AI agent implements one step at a time, reports and stops; the human reviews, commits and pushes. The agent can create the step branch but cannot stage, commit or push (enforced by permission rules in `.claude/settings.json`).
- **Why:** reviewable, small changes; the human understands every line that enters the history; quality gates (CI, boundaries, tests) catch mistakes.
- **Alternatives:** the agent commits and opens PRs on its own (faster, less control); no AI (slower).
- **Cost:** slower than autonomous operation. That is intentional.
- **Revisit when:** trust and test coverage justify bigger steps.


## 3. Architecture

### 3.1 Diagram

```mermaid
flowchart LR
  subgraph Browser
    Shell[shell<br/>host, router, footer, toasts, Sentry, MSW]
    Header[header<br/>remote]
    Catalog[catalog<br/>remote]
    Cart[cart<br/>remote + CartService]
  end
  Shell -- loadRemote --> Header
  Shell -- loadRemote --> Catalog
  Shell -- loadRemote --> Cart
  Catalog -- cart:add, ui:toast --> Cart
  Cart -- cart:updated --> Header
  Header -- URL ?q= --> Catalog
  Shell -- reads --> RJ[(remotes.json)]
  Shell -- reads --> MJ[(meta.json of each remote)]
```

### 3.2 Apps and packages

| Name | Path | Port (dev) | Role |
|---|---|---|---|
| `@mp/shell` | `apps/shell` | 3000 | Host |
| `@mp/header` | `apps/header` | 3001 | Remote (horizontal) |
| `@mp/catalog` | `apps/catalog` | 3002 | Remote (vertical) |
| `@mp/cart` | `apps/cart` | 3003 | Remote (vertical) + headless service |
| `@mp/ui` | `packages/ui` | n/a | Design tokens and base components (internal source package) |
| `@mp/contracts` | `packages/contracts` | n/a | Zod schemas, event helpers, remote module types |
| `@mp/config` | `packages/config` | n/a | tsconfig presets, ESLint config, shared Rsbuild helpers |

### 3.3 Exposed modules (the public surface of each remote)

| Remote | Module | Type |
|---|---|---|
| header | `./Header` | default export `ComponentType` |
| catalog | `./Routes` | default export `ComponentType` (renders its own sub-routes with `<Routes>`) |
| catalog | `./mocks` | `{ handlers: RequestHandler[] }` |
| cart | `./Routes` | default export `ComponentType` |
| cart | `./CartService` | `{ init(): () => void }` (returns a dispose function) |
| cart | `./mocks` | `{ handlers: RequestHandler[] }` |

The TypeScript types of these modules live in `@mp/contracts` (`remotes.ts`) and are the single description of the remote contract. Both the shell and the remotes import them.

### 3.4 Runtime remote registry

The shell has no static `remotes` in its build config. At startup it fetches `/remotes.json`:

```json
{
  "header":  { "manifest": "http://localhost:3001/mf-manifest.json" },
  "catalog": { "manifest": "http://localhost:3002/mf-manifest.json" },
  "cart":    { "manifest": "http://localhost:3003/mf-manifest.json" }
}
```

It registers them with the Module Federation runtime (`init` / `registerRemotes`) and loads modules with `loadRemote('catalog/Routes')`. Production uses a different `remotes.json` pointing to the deployed URLs. Changing a remote URL or rolling back a remote requires editing this file only, not rebuilding the shell. `remotes.json` must be served with `Cache-Control: no-cache`.

### 3.5 Routing contract

- The shell owns the single `createBrowserRouter`. Remotes render inside it and use `react-router` hooks and `<Link>`, so `react-router` is a shared singleton.
- Remotes own their sub-routes relative to the mount path (`catalog` renders `/` and `:productId` under `/catalog`; `cart` renders `/`, `checkout`, `confirmation/:orderId` under `/cart`).
- Remotes never navigate to another remote's internal paths except via the public paths listed in `openspec/specs/shell/spec.md` (Routing).

### 3.6 URL contract

The catalog's search params (`q`, `category`, `sort`, `page`) are a public contract. The header writes `q`. Other remotes may link to `/catalog?category=Books`. Changing these names is a breaking change and needs a changeset note.

### 3.7 Event contract

Transport: `window.dispatchEvent(new CustomEvent('mp:<name>', { detail }))`. Events are not bound to any module instance, so they work even if two copies of a library exist.

Every `detail` is an envelope validated by Zod: `{ v: 1, ...payload }`. `v` is the contract version of that event.

| Event | Sender | Receiver | Payload |
|---|---|---|---|
| `cart:add` | catalog | CartService | `{ productId: string, title: string, unitPriceCents: int >= 0, imageUrl: string, quantity: int 1..10 }` |
| `cart:remove` | cart UI / any | CartService | `{ productId: string }` |
| `cart:snapshot-request` | header | CartService | `{}` |
| `cart:updated` | CartService | header, any | `{ items: CartItem[], totalQuantity: int, subtotalCents: int }` |
| `ui:toast` | any | shell | `{ kind: 'info' \| 'success' \| 'error', message: string (max 140) }` |
| `session:changed` (optional) | shell | any | `{ user: { id: string, name: string } \| null }` |
| `session:login-request` (optional) | header | shell | `{}` |
| `session:logout-request` (optional) | header | shell | `{}` |
| `session:snapshot-request` (optional) | header, cart | shell | `{}` |

`CartItem = { productId, title, unitPriceCents, imageUrl, quantity }`.

`@mp/contracts` provides:

- `emit(name, payload)`: validates before dispatch. In development it throws on invalid payloads. In production it reports through the configured `onInvalid` callback and does not dispatch.
- `on(name, handler)`: validates on receipt. Invalid events are dropped and reported through `onInvalid`. Returns an unsubscribe function.
- `configureContracts({ onInvalid })`: the shell sets this to log a warning and send a Sentry breadcrumb. The package itself has no Sentry dependency.
- Optional subpath `@mp/contracts/react`: `useEvent(name, handler)` hook.

### 3.8 Storage keys and env vars

Storage: `mp:cart:v1` (cart), `mp:mock` (mock switch), `mp:session:v1` (optional demo session, `sessionStorage`, shell only).

Env vars (Rsbuild exposes `PUBLIC_*` to the client):

| Var | Used by | Meaning |
|---|---|---|
| `PUBLIC_ENABLE_MOCKS` | shell | `true` starts MSW (default true in dev and in the deployed demo) |
| `PUBLIC_SENTRY_DSN` | shell | If empty, Sentry is a no-op |
| `PUBLIC_SENTRY_ENV` | shell | `development`, `demo` |
| `PUBLIC_ENABLE_DEBUG` | shell | Shows error-trigger buttons on `/about` |
| `PUBLIC_APP_VERSION`, `PUBLIC_GIT_SHA` | all apps | Injected at build time from package.json and git |
| `PUBLIC_ASSET_PREFIX` | all apps (production builds) | Absolute URL prefix for the app's assets, set per deployment (gotcha 11). Unset in dev |
| `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` | CI only | Source map upload. Never committed |

---

## 4. Tech stack

Use the latest stable versions at implementation time and verify config against the current official docs.

- Node LTS (pin with `.nvmrc`), pnpm workspaces, Turborepo
- TypeScript (strict), React, React Router (data router, `createBrowserRouter`)
- Rsbuild (Rspack) with `@rsbuild/plugin-react`
- Module Federation 2.0: `@module-federation/enhanced` and `@module-federation/rsbuild-plugin`
- TanStack Query, Zustand (with `persist`)
- Zod
- MSW (browser worker for the app, `msw/node` for tests)
- Sentry (`@sentry/react`) and `@sentry/cli` for source maps
- Changesets
- ESLint 10 flat config, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-boundaries`, Prettier
- Vitest and Testing Library, Playwright
- GitHub Actions for CI, Cloudflare Pages for deployment (Vercel or Netlify are equivalent alternatives)
- CSS Modules plus CSS variables (design tokens). No CSS-in-JS.

---

## 5. Repository layout

```
.
├─ CLAUDE.md                       agent rules (imports openspec/project.md and WORKFLOW.md)
├─ AGENTS.md                       pointer for other agents
├─ README.md
├─ package.json
├─ pnpm-workspace.yaml
├─ turbo.json
├─ tsconfig.base.json
├─ eslint.config.mjs
├─ .nvmrc  .npmrc  .gitignore  .editorconfig  .prettierrc
├─ .claude/settings.json           permission rules (agent creates branches only; no add, commit or push)
├─ .changeset/
├─ .github/
│  ├─ workflows/ci.yml
│  └─ dependabot.yml
├─ openspec/                       this spec (project, WORKFLOW, specs, changes)
├─ docs/
│  ├─ stack-verification.md        Step 0 output: pinned versions and compatibility findings
│  ├─ ci.md                        CI overview and the branch protection settings to enable
│  ├─ boundaries.md
│  ├─ resilience.md
│  ├─ versioning.md
│  ├─ deployment.md
│  ├─ architecture.md
│  └─ adr/
│     ├─ 0001-module-federation-over-alternatives.md
│     ├─ 0002-no-nextjs.md
│     ├─ 0003-state-sharing-between-remotes.md
│     ├─ 0004-events-and-url-as-contracts.md
│     └─ 0005-sentry-in-federated-apps.md
├─ e2e/                            Playwright
├─ scripts/                        write-meta, sentry upload, check helpers
├─ packages/
│  ├─ config/
│  ├─ contracts/
│  └─ ui/
└─ apps/
   ├─ shell/
   ├─ header/
   ├─ catalog/
   └─ cart/
```

Each app has: `rsbuild.config.ts`, `src/index.ts` (async bootstrap: `import('./bootstrap')`), `src/bootstrap.tsx`, `src/standalone.tsx` (bare dev page used when running the app alone), `src/exposes/*`, `public/`.


## 6. Cross-cutting rules

### 6.1 Module Federation

- Every app (host or remote) uses the async bootstrap pattern: `index.ts` only does `import('./bootstrap')`. Otherwise shared modules fail to initialize.
- `shared` (singleton, `requiredVersion` from package.json, no eager): `react`, `react-dom`, `react-router`, `msw`. `msw` stays shared until Step 9 tests the not-shared variant (the Step 0 prototype worked either way).
- Not shared on purpose (variant 2 in ADR 0003): `@tanstack/react-query`, `zustand`, `zod`, `@mp/ui`, `@mp/contracts`. Each remote bundles its own copy, which makes contract and design-system version drift real and visible.
- All remotes must use the same React major. The shell warns in the console if a remote fails the version check.
- Dev servers must allow cross-origin requests (CORS) so the shell on port 3000 can load remotes from other ports.
- Remote manifest name: `mf-manifest.json`. Hashed assets are cached as immutable. The manifest and `remotes.json` and `meta.json` are `no-cache`.

### 6.2 Boundaries and contracts

- ESLint boundaries (Step 8):
  - Apps may import from `packages/*` only. Not from other apps.
  - Packages may import only from packages that are lower in this order: `config` < `contracts` < `ui`. (`contracts` and `ui` do not import from apps.)
  - Only the shell may import remote specifiers (`header/*`, `catalog/*`, `cart/*`). Add `no-restricted-imports` patterns for each remote app that forbid the other remotes' specifiers.
- Runtime validation: every event crossing a boundary is validated with Zod on both emit and receive.
- Contract changes: schema changes go through `@mp/contracts` and get a changeset. A breaking payload change bumps the event's `v`, and receivers accept both the old and the new version for one release.

### 6.3 State

- Server state: TanStack Query, one `QueryClient` per remote (no sharing across remotes in the main implementation).
- Client state: Zustand, only inside the remote that owns it. The cart store is private to `cart`. Other remotes see it only through `cart:updated`.
- URL state: filters, search, pagination.
- Cross-remote communication: events (commands and notifications) and URL. No shared global store.
- Step 19 compares this against a shared `QueryClient` and store and records the findings in ADR 0003.

### 6.4 Mocks

- The shell starts the MSW worker (`public/mockServiceWorker.js` in the shell) before rendering, then loads `./mocks` from each remote and registers all handlers. A remote that is down is skipped with a console warning.
- A running remote in standalone mode starts its own worker with its own handlers, so each remote can be developed alone.
- Because the page origin is the shell's origin, requests from all remotes go through the shell's one service worker.

### 6.5 Observability (Sentry)

- Initialize Sentry exactly once, in the shell. Remotes do not call `Sentry.init`. Multiple inits in one page conflict.
- `RemoteBoundary` catches render errors of a remote and calls `Sentry.captureException` with tags: `remote` (name), `remote_version` (from its `meta.json`), plus `module`.
- Global handlers and breadcrumbs are enabled. Breadcrumb for each contract violation (`onInvalid`).
- `beforeSend` scrubs PII: strip the email and address fields from request bodies and breadcrumbs.
- Source maps: each app uploads its own maps in CI using debug IDs (`sentry-cli sourcemaps inject` then `upload`), so symbolication does not depend on a single release name. The release of the shell is `shell@<version>`.
- With an empty DSN, Sentry does nothing and the app works normally.

### 6.6 Styling

- `@mp/ui` ships `tokens.css` (CSS variables with the `--mp-` prefix: colors, spacing, radii, typography, shadows) and components with CSS Modules.
- The shell imports `tokens.css` once. Components use only tokens, never hardcoded colors.
- Each app scopes its CSS through CSS Modules. No global selectors except the shell's reset.
- `@mp/ui` is an internal source package (no build step). Apps must include the workspace package path in their Rsbuild `source.include` so TypeScript is transpiled.

### 6.7 Testing

- Vitest and Testing Library: contracts (schemas, emit/on, invalid events), cart store and service (add, increment, clamp, remove, totals, shipping rule, persist, snapshot request), catalog hooks (with `msw/node`), `RemoteBoundary`.
- Playwright (Step 20): full flows against the real built apps.

### 6.8 Accessibility basics

- Every interactive element is keyboard reachable. Form fields have labels and error messages linked with `aria-describedby`. Toasts use `aria-live="polite"`. Images have alt text. Color contrast follows tokens designed for AA.

---

## 7. Known gotchas (read before Step 6)

1. Missing async bootstrap gives the error "Shared module is not available for eager consumption".
2. Two copies of `react` or `react-router` cause invalid hook calls or "useNavigate may be used only in the context of a Router". Both must be singletons.
3. Workspace packages resolve outside the app root. Without `source.include`, TypeScript sources from `packages/*` are not transpiled.
4. Dev CORS: remotes need `Access-Control-Allow-Origin` in dev and in production (Cloudflare `_headers`).
5. Caching: if `mf-manifest.json` or `remotes.json` is cached, the shell loads stale remotes after a deploy.
6. MSW: one service worker per origin and scope. Do not register workers from remotes while embedded. Share `msw` as a singleton until Step 9 re-checks it.
7. Sentry: do not call `init` in remotes. Tag errors by remote instead.
8. SPA routing on static hosting needs a fallback (`/* /index.html 200`) for the shell. Remotes are not navigated directly, they only serve assets.
9. `cart:add` can be emitted before CartService is ready if the shell initializes it late. The shell must `await` CartService init before rendering routes.
10. Module Federation with a dynamic `remotes.json` loses build-time type generation. Types come from `@mp/contracts/remotes`.
11. A production remote needs an absolute `output.assetPrefix` (set per deployment, for example from `PUBLIC_ASSET_PREFIX`). Without it the manifest has a relative `publicPath`, the shell asks its own origin for the remote's JS and gets HTML (`Unexpected token '<'`, `#RUNTIME-001`).
12. Never mix a development build with a production build of React across the shell and a remote. A dev remote under a production shell failed with `dispatcher.getOwner is not a function`. Local checks must use the same mode for all apps.
13. The Module Federation plugin warns when `server.cors` is `true`. Use an allowlist: `server.cors: { origin: [...] }`.
14. React Router 8: `RouterProvider` is imported from `react-router/dom`; `react-router-dom` no longer exists. `createBrowserRouter` is still imported from `react-router`.
15. `@testing-library/react` needs `@testing-library/dom` installed explicitly.
16. `eslint-plugin-boundaries` 7 needs `'import/resolver': { node: { extensions: ['.js', '.jsx', '.ts', '.tsx'] } }`, uses the `boundaries/dependencies` rule with `policies`, and does not classify imports by workspace package name. Keep `no-restricted-imports` for app package names.

See `docs/stack-verification.md` for the evidence behind items 11 to 16.

---

## 8. Decision log

Append entries here when a decision changes or a new one is made. Newest last. Format:

```
### YYYY-MM-DD, Step N: <short title>
- Decision: ...
- Reason: ... (docs, measurement, failed attempt)
- Alternatives considered: ...
- Affects: D?, files, steps
```

### 2026-12-13, Step 0: Pin TypeScript 6.0.3
- Decision: use TypeScript 6.0.3, not 7.
- Reason: `typescript-eslint` 8.75.0 declares `typescript >=4.8.4 <6.1.0`, so it does not install with TypeScript 7 (npm registry peer range). See `docs/stack-verification.md`.
- Alternatives considered: TypeScript 7 without type-aware lint (loses lint rules); the `@typescript/typescript6` compatibility package (extra moving part).
- Affects: section 4, Steps 1 and 2. Revisit when `typescript-eslint` supports TypeScript 7.

### 2026-12-13, Step 0: Current majors of the tooling
- Decision: use ESLint 10 (flat config), React Router 8, Rsbuild 2 and MSW 3, and pin the exact versions from `docs/stack-verification.md`. Node 24 LTS (`.nvmrc`: `24`).
- Reason: these are the current stable majors. Peer ranges and the prototype agree. Node 24 is what was tested; Node 26 is also LTS but was not run.
- Alternatives considered: older majors (more written guidance, no benefit); Node 26 (newer, untested here).
- Affects: section 4 (ESLint 9 becomes ESLint 10), D6 (`RouterProvider` comes from `react-router/dom`), D13, Steps 1, 2 and 6.

### 2026-12-13, Step 0: Keep `no-restricted-imports` next to boundaries
- Decision: Step 8 keeps `no-restricted-imports` patterns for app package names (`@mp/shell`, `@mp/header`, `@mp/catalog`, `@mp/cart`) in addition to `eslint-plugin-boundaries`, and `lint:boundaries-check` covers the workspace-name case. `eslint-plugin-boundaries` 7 needs `'import/resolver': { node: { extensions: [...] } }` and uses the `boundaries/dependencies` rule.
- Reason: in the prototype, a relative cross-app import was reported but an import by workspace name (a pnpm symlink in `node_modules`) was not.
- Alternatives considered: boundaries alone (leaves a gap); dependency-cruiser (another tool).
- Affects: D12, section 6.2, Step 8.

### 2026-12-13, Step 0: `msw` stays shared until Step 9
- Decision: keep `msw` in the shared singleton list (D13, section 6.1). Step 9 tests the not-shared variant with the real mock setup and decides then.
- Reason: in the prototype the mock worked with `msw` shared and not shared, so the requirement is unproven, but sharing costs nothing.
- Alternatives considered: remove it from `shared` now (unproven for the real handlers).
- Affects: D13, section 6.1, Step 9.

### 2026-12-13, Step 0: Turn off federated type generation
- Decision: the shared Rsbuild helper in `@mp/config` (Step 2) turns off Module Federation type generation (`dts`) for apps. Types for remotes stay hand-written in `@mp/contracts/remotes`.
- Reason: with a dynamic `remotes.json` the host does not use generated types (D7), and the remote build otherwise emits `@mf-types.zip` and extra output.
- Alternatives considered: keep generation as an extra check (noisier builds, no benefit now).
- Affects: D7, section 7 gotcha 10, Step 2.

### 2026-12-13, Step 2: Add `eslint-plugin-simple-import-sort`
- Decision: add `eslint-plugin-simple-import-sort` 14.0.0 to `@mp/config` for import and export ordering. It replaces the core `sort-imports` rule in the shared ESLint base.
- Reason: task 2.2 asks for import ordering, and core ESLint rules cannot sort by path group. The plugin has no peer conflicts (`eslint >=5`) and the human approved it.
- Alternatives considered: core `sort-imports` only (no grouping); `eslint-plugin-import-x` (larger, resolver setup, overlaps with `eslint-plugin-boundaries`).
- Affects: section 4 (ESLint plugins), Step 2.

### 2026-12-13, Step 3: No pull request template, no README badge yet
- Decision: the repository has no `.github/pull_request_template.md`, and the "Pull request template" requirement is removed from `specs/ci/spec.md`. The agent prints the pull request text at the end of each Step Report and the human pastes it. The README gets no CI badge until there is real functionality (Step 23).
- Reason: the human prefers to receive the PR text per step instead of a generic checklist. The checklist items stay covered by the Step Report and `WORKFLOW.md`.
- Alternatives considered: keep the template (rejected by the human).
- Affects: `specs/ci/spec.md`, section 5 file tree, Step 3 (3.6), `WORKFLOW.md` (the "Pull request text" part of the Step Report replaces the template).

### 2026-12-14, Step 9: Keep `msw` shared (not required, kept for the spec)
- Decision: keep `msw` in the shared singleton list (D13, section 6.1, `specs/mock-api` Ownership and placement).
- Reason: with the real catalog handlers, production builds of the shell and the catalog showed the product list through the shell's one service worker with `msw` shared and with `msw` removed from `shared` (checked in Chrome, both variants). So sharing is not required. It stays because the mock-api spec says `msw` SHALL be a shared singleton, it costs nothing, and it avoids two copies of `msw` core if handlers ever rely on shared internal state. The human can drop it later by removing `msw` from `SHARED_SINGLETONS` in `@mp/config`.
- Alternatives considered: remove `msw` from `shared` (works today, less coupling, one fewer shared version rule, but the spec and D13 would need a change).
- Affects: D13, section 6.1, `specs/mock-api`.

### 2026-12-15, Step 19: Keep one QueryClient and store per remote
- Decision: D10 and 6.3 stay as written. Shared `@tanstack/react-query` and `zustand` are not adopted.
- Reason: the measured experiment (ADR 0003) showed +1 percent JavaScript, the same API requests and no duplicated library bytes on the catalog page, and the shared cart store coupled the header to the cart's store shape without a compile-time check.
- Alternatives considered: shared Query only (revisit when a second remote uses Query); shared Zustand store (rejected).
- Affects: D10, section 6.3, `docs/adr/0003-state-sharing-between-remotes.md`.

### 2026-12-16, Step 22: Two more session events
- Decision: add `session:logout-request` (header to shell) and `session:snapshot-request` (header and cart to shell), both `{}`, next to the two session events of 3.7. The shell answers a snapshot request with `session:changed`.
- Reason: 3.7 had no way to sign out, and a remote that loads after the shell started (the header, the cart page) would miss the startup `session:changed`. The cart already solves the same problem with `cart:snapshot-request`.
- Alternatives considered: one `session:login-request` event with an `action` field (changes an existing contract and the name lies); no snapshot (a header loaded late, or after a reload, would show Sign in while signed in).
- Affects: 3.7, 3.8, `specs/header`, `specs/shell`, `specs/cart`.

