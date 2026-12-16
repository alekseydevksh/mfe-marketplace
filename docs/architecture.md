# Architecture

How the marketplace is put together, in the order a request meets it. For the reasons behind each
choice read the decisions in [design.md](../openspec/changes/build-marketplace/design.md) (D1 to
D19) and the ADRs in [docs/adr/](./adr/). For required behavior read the specs in
[openspec/specs/](../openspec/specs/).

## The apps

| App           | Path           | Dev port | Role                                                       | Split      |
| ------------- | -------------- | -------- | ---------------------------------------------------------- | ---------- |
| `@mp/shell`   | `apps/shell`   | 3000     | Host: page, router, layout, toasts, Sentry, MSW worker     | n/a        |
| `@mp/header`  | `apps/header`  | 3001     | Remote: logo, nav, search, cart badge, session control     | horizontal |
| `@mp/catalog` | `apps/catalog` | 3002     | Remote: product list, filters, product detail              | vertical   |
| `@mp/cart`    | `apps/cart`    | 3003     | Remote: cart page, checkout, plus a headless `CartService` | vertical   |

Packages are internal source packages with no build step. Each app compiles the parts it uses:

| Package         | Contents                                                   | May import            |
| --------------- | ---------------------------------------------------------- | --------------------- |
| `@mp/config`    | tsconfig presets, ESLint config, Rsbuild helper            | nothing               |
| `@mp/contracts` | Zod event schemas, `emit` and `on`, remote module types    | `config`              |
| `@mp/ui`        | Design tokens (`--mp-*`) and base components (CSS Modules) | `config`, `contracts` |

A **horizontal split** gives one page to several apps: the header is a separate app that sits on every
page next to whatever the router shows. A **vertical split** gives a whole domain to one app: the
catalog owns `/catalog/*` from the list to the product page, the cart owns `/cart/*`.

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
  Catalog -- cart:add --> Cart
  Catalog -- ui:toast --> Shell
  Cart -- cart:updated --> Header
  Header -- session:login-request --> Shell
  Shell -- session:changed --> Header
  Shell -- session:changed --> Cart
  Header -- URL ?q= --> Catalog
  Shell -- reads --> RJ[(remotes.json)]
  Shell -- reads --> MJ[(meta.json of each remote)]
```

## Start-up sequence

`apps/shell/src/bootstrap.tsx`, in order:

1. `initSentry`: the one `Sentry.init` in the page. A no-op without `PUBLIC_SENTRY_DSN`.
2. `setupContracts`: connects `configureContracts({ onInvalid })` to a console warning and a Sentry breadcrumb.
3. `initSession`: the demo session stub; emits the stored state and answers `session:snapshot-request`.
4. `registerRemotesFromRegistry`: fetches `/remotes.json` and registers every remote with the Module Federation runtime. A failure is not fatal.
5. `startMocks` (when `PUBLIC_ENABLE_MOCKS` is true): starts the MSW worker, then loads `./mocks` from each remote and registers their handlers. A remote that does not answer in 5 s is skipped.
6. `initCartService`: loads `cart/CartService` and calls `init()` before any route renders, so a `cart:add` is never lost. If the cart is down the shell continues and shows a toast.
7. Render `RouterProvider`. The layout mounts `header/Header`. Routes mount `catalog/Routes` and `cart/Routes`, each inside `RemoteBoundary`.

Every app starts through `index.ts`, which only does `import('./bootstrap')`. Without this async
boundary the shared singletons cannot initialize.

## Composition

- **Runtime registry.** `remotes.json` maps a remote name to its `mf-manifest.json` URL. The shell has no remote URLs in its build. Production writes a different file at build time from `REMOTE_*_URL` (`scripts/write-remotes.mjs`), served with `no-cache`.
- **Exposed modules** (the public surface of each remote, typed in `@mp/contracts/remotes`):

  | Remote  | Module          | Shape                    |
  | ------- | --------------- | ------------------------ |
  | header  | `./Header`      | default `ComponentType`  |
  | catalog | `./Routes`      | default `ComponentType`  |
  | catalog | `./mocks`       | `{ handlers }`           |
  | cart    | `./Routes`      | default `ComponentType`  |
  | cart    | `./CartService` | `{ init(): () => void }` |
  | cart    | `./mocks`       | `{ handlers }`           |

  Each remote can also expose `./DebugCrash`, only in a build with `PUBLIC_ENABLE_DEBUG=true`.

- **Shared singletons:** `react`, `react-dom`, `react-router`, `msw`. Everything else (Query, Zustand, Zod, `@mp/ui`, `@mp/contracts`) is bundled per remote on purpose.
- **Routing.** The shell owns the one `createBrowserRouter`. A remote renders its own sub-routes below its mount path (`/catalog/:productId`, `/cart/checkout`, `/cart/confirmation/:orderId`).
- **Shape check.** After loading a module the shell checks it against the contract (`module-shape.ts`). A mismatch is a load error, not a crash later.

## Communication

Apps never import each other (lint enforces it, see [boundaries.md](./boundaries.md)). Three channels
connect them, and each is validated at the edge:

| Channel    | Example                                             | Validated by                                                |
| ---------- | --------------------------------------------------- | ----------------------------------------------------------- |
| Events     | `cart:add`, `cart:updated`, `ui:toast`, `session:*` | Zod on emit and on receive                                  |
| URL params | `?q=`, `category`, `sort`, `page` on `/catalog`     | `parseCatalogParams` (invalid values fall back to defaults) |
| The shell  | loading remotes, routing, toasts, session           | the remote module types                                     |

[ADR 0004](./adr/0004-events-and-url-as-contracts.md) has the rules and an example.
There is no shared global store ([ADR 0003](./adr/0003-state-sharing-between-remotes.md) has the measurements).

## Data and state

| Kind         | Tool                                      | Owner                                               |
| ------------ | ----------------------------------------- | --------------------------------------------------- |
| Server state | TanStack Query, one client per remote     | the remote that fetches                             |
| Client state | Zustand, `persist` key `mp:cart:v1`       | the cart remote, private; others see `cart:updated` |
| URL state    | search params                             | the catalog                                         |
| Session      | memory + `sessionStorage` `mp:session:v1` | the shell                                           |

The API is mocked in the browser with MSW, in development and in the deployed demo. Each remote owns
the handlers of its domain (`catalog`: products and categories, `cart`: orders). The page origin is
the shell's, so one service worker serves all remotes. `localStorage['mp:mock']` set to `slow` or
`error` changes the behavior. Money is integer cents and is formatted only by `Price` from `@mp/ui`.

## Resilience

Every remote is rendered inside `RemoteBoundary`. A load failure retries twice with backoff, then
shows a per-remote fallback with Retry. A render error shows the fallback at once. Only the slot of
the failing remote changes. Details and a manual test are in [resilience.md](./resilience.md).

## Observability

One `Sentry.init`, in the shell. `RemoteBoundary` tags each error with `remote`, `remote_version`,
`module` and `error_kind`. Contract violations become breadcrumbs. PII is scrubbed before sending.
Each app uploads its own source maps matched by debug ID. See [ADR 0005](./adr/0005-sentry-in-federated-apps.md).
The `/about` page lists the build of every app (version, commit, build time) from each `meta.json`.

## Build, versions and deploy

- **Build:** Turborepo runs `build` in dependency order. Each app build ends with `write-meta`, which writes `dist/meta.json`.
- **Versions:** Changesets, private packages, no publishing ([versioning.md](./versioning.md)). The app version appears in `meta.json`, on `/about` and in Sentry.
- **Deploy:** four Cloudflare Pages projects, one per app. A remote needs an absolute `PUBLIC_ASSET_PREFIX`. `_headers` set CORS and caching: hashed assets are immutable, manifests, `meta.json` and `remotes.json` are `no-cache` ([deployment.md](./deployment.md)).
- **Independent deploy:** changing the catalog redeploys only `mp-catalog`. The shell reads the new manifest on the next page load. Rolling back one remote is a rollback of that one project.

## Testing and CI

| Layer              | Tool                                               | Where                            |
| ------------------ | -------------------------------------------------- | -------------------------------- |
| Unit and component | Vitest, Testing Library, `msw/node`                | next to the code, `*.test.ts(x)` |
| Boundaries         | ESLint + `lint:boundaries-check`                   | `packages/config`                |
| End to end         | Playwright (Chromium), production builds, mocks on | `e2e/`                           |

CI (`.github/workflows/ci.yml`) runs `format:check`, `lint`, `typecheck`, `test`, `build` and
`lint:boundaries-check` (job `verify`), a changeset check, and the e2e suite ([ci.md](./ci.md)).
Spec scenarios become tests named after the scenario.

## Where to look

| I want to know...                 | Read                                             |
| --------------------------------- | ------------------------------------------------ |
| why a technology was chosen       | `design.md` section 2, [docs/adr/](./adr/)       |
| what a feature must do            | `openspec/specs/<capability>/spec.md`            |
| which versions are pinned and why | [stack-verification.md](./stack-verification.md) |
| what breaks and how it was fixed  | `design.md` section 7 (known gotchas)            |
| how a decision changed            | `design.md` section 8 (decision log)             |
