# mfe-marketplace

A small marketplace storefront built as **micro-frontends**: four independently built and deployed apps that the browser composes at runtime. Browse products, add to cart, check out (mocked).

**Live demo: <https://mp-shell.pages.dev>**

![The catalog page: header, category chips, sort and a grid of products](./docs/img/catalog.png)

The point of the project is not the shop. It is to show, in code you can run, what micro-frontends give you (independent deploys, enforced boundaries, resilience) and what they cost (duplicated code, version drift, operational complexity), with measurements and written decisions.

Stack: pnpm + Turborepo, Rsbuild, Module Federation 2.0, React, React Router, Zod, TanStack Query, Zustand, MSW, Sentry, Changesets, Vitest, Playwright, GitHub Actions, Cloudflare Pages.

## Architecture in one minute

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

| App           | Port | Role                                                                            | Split      |
| ------------- | ---- | ------------------------------------------------------------------------------- | ---------- |
| `@mp/shell`   | 3000 | Host. Owns the page, the router, toasts, Sentry and the mock API worker.        | n/a        |
| `@mp/header`  | 3001 | Remote. Logo, navigation, search, cart badge, sign in.                          | horizontal |
| `@mp/catalog` | 3002 | Remote. Product list with URL filters, product page.                            | vertical   |
| `@mp/cart`    | 3003 | Remote. Cart page and checkout, plus a headless `CartService` the shell starts. | vertical   |

Three shared packages are internal source packages: `@mp/contracts` (event schemas), `@mp/ui` (design tokens and components), `@mp/config` (TypeScript, ESLint and Rsbuild config).

- **Horizontal split:** one page, several apps. The header is its own app and sits above whatever route is shown.
- **Vertical split:** one app owns a whole domain, all its pages and its data. The catalog owns `/catalog/*`, the cart owns `/cart/*`.

The shell has no remote URLs in its build. At start-up it fetches `remotes.json` and registers the remotes. Updating or rolling back a remote is a change to that file or to that remote's own deployment. More in [docs/architecture.md](./docs/architecture.md).

## How the apps talk to each other

Apps never import each other. Only three things connect them: the shell, **typed events**, and **URL search params**. There is no shared store.

```ts
// catalog: the user clicks "Add to cart"
emit('cart:add', { productId, title, unitPriceCents, imageUrl, quantity: 1 });

// cart (CartService): validates, updates its own store, then tells everyone
emit('cart:updated', { items, totalQuantity, subtotalCents });

// header: validates and shows the badge
on('cart:updated', ({ totalQuantity }) => setCount(totalQuantity));
```

Every event is validated with Zod when it is sent and when it is received. An invalid event is dropped and reported, so a remote deployed at a different time cannot corrupt another one. The catalog's `q`, `category`, `sort` and `page` URL params are a public contract too, so `/catalog?category=Books` is a valid link from anywhere. See [ADR 0004](./docs/adr/0004-events-and-url-as-contracts.md).

## Boundaries and contracts

The rules are enforced by lint on every pull request, not by convention: apps import only from `packages/*`, packages import only lower packages, and only the shell uses remote specifiers such as `cart/Routes`. `pnpm lint:boundaries-check` lints files that break each rule and fails if ESLint stays quiet, so the rules cannot silently stop working. See [docs/boundaries.md](./docs/boundaries.md).

## Resilience

Every remote is rendered inside a `RemoteBoundary`. If the catalog cannot be loaded, the header, the cart and the footer keep working, the catalog slot shows a message with **Retry**, and a retry recovers without reloading the page. A render error is handled the same way. Details and how to try it by hand: [docs/resilience.md](./docs/resilience.md). The Playwright suite covers it by switching a remote off and on.

## Observability

One `Sentry.init`, in the shell. Errors caught by `RemoteBoundary` carry the tags `remote`, `remote_version` and `module`, so an issue says which app and which build failed. Each app uploads its own source maps, matched by debug ID. Without a DSN Sentry does nothing. The `/about` page shows the version, commit and build time of every app. See [ADR 0005](./docs/adr/0005-sentry-in-federated-apps.md).

## Independent deploys

Each app is its own Cloudflare Pages project. A comment-only change to the catalog redeployed `mp-catalog` and nothing else. The `/about` page then showed a new build for the catalog row only, and a rollback of that one project restored the old row. The steps to reproduce it, and the environment variables, are in [docs/deployment.md](./docs/deployment.md).

## Run it locally

Needs Node 24 (see `.nvmrc`) and pnpm (`corepack enable` picks the pinned version).

```sh
pnpm install
pnpm dev                      # all four apps
```

Open <http://localhost:3000>.

| App     | URL                   | Run alone                       |
| ------- | --------------------- | ------------------------------- |
| shell   | http://localhost:3000 | `pnpm --filter @mp/shell dev`   |
| header  | http://localhost:3001 | `pnpm --filter @mp/header dev`  |
| catalog | http://localhost:3002 | `pnpm --filter @mp/catalog dev` |
| cart    | http://localhost:3003 | `pnpm --filter @mp/cart dev`    |

Each remote runs alone with its own mock worker and a memory router. The shell needs the remotes running to show them, and shows a fallback for any that are not.

Environment variables (all optional locally; the shell reads `apps/shell/.env`, see `apps/shell/.env.example`):

| Variable              | Meaning                                                                    |
| --------------------- | -------------------------------------------------------------------------- |
| `PUBLIC_ENABLE_MOCKS` | `true` starts the mock API (default in dev and in the demo)                |
| `PUBLIC_SENTRY_DSN`   | Empty means Sentry does nothing                                            |
| `PUBLIC_ENABLE_DEBUG` | `true` shows crash buttons on `/about` (set it for all apps, see ADR 0005) |

In the browser console, `localStorage.setItem('mp:mock', 'error')` makes every API call fail and `'slow'` delays it. The full list of variables for production builds is in [docs/deployment.md](./docs/deployment.md).

Commands:

```sh
pnpm lint                 # ESLint, including the boundary rules
pnpm typecheck
pnpm test                 # Vitest and Testing Library
pnpm build
pnpm lint:boundaries-check
pnpm e2e:build && pnpm e2e   # Playwright against production builds (stop pnpm dev first)
pnpm changeset            # describe a change for versioning
```

## Testing and CI

- **Unit and component tests** (Vitest, Testing Library, `msw/node`) sit next to the code.
- **Every scenario in `openspec/specs/` has a test** named after it.
- **End-to-end tests** (Playwright, Chromium) run against production builds of all four apps: browsing, cart, checkout, session, a failing remote, an invalid event, and a simulated independent deploy.
- **CI** (GitHub Actions) runs format check, lint, typecheck, tests, build and the boundary self-test; a changeset check on pull requests; and the e2e suite. See [docs/ci.md](./docs/ci.md).

## Trade-offs and limitations

These are real costs, not footnotes.

- **No SSR and no SEO.** This is a client-side SPA, on purpose ([ADR 0002](./docs/adr/0002-no-nextjs.md)). First paint waits for JavaScript.
- **Duplicated libraries.** Query, Zustand, Zod and `@mp/ui` are bundled in each remote that uses them. In the measured case this was cheap (+1 percent with sharing, nothing duplicated yet), but it grows with every remote that adds Query. See [ADR 0003](./docs/adr/0003-state-sharing-between-remotes.md).
- **`@mp/ui` drift.** Each remote ships its own copy of the design system, so two remotes can show slightly different buttons after separate deploys. That drift is real and `/about` shows the versions. Publishing the package or federating it would fix it and add coupling.
- **Shared singletons couple versions.** `react`, `react-dom` and `react-router` must match across all apps.
- **Operational complexity.** Four projects to build and deploy, CORS and cache headers that must be right, an absolute asset URL per production remote, and a list of failure modes in [design.md section 7](./openspec/changes/build-marketplace/design.md).
- **No generated types for remotes.** With a runtime registry the remote types are written by hand in `@mp/contracts` and checked when a module loads.
- **Harder debugging.** An issue can be in the shell, a remote or the contract between them. Tags and `/about` help, they do not remove the problem.
- **The backend is a mock.** MSW answers in the browser, also in the demo. There is no database, login or payment.

## When NOT to use micro-frontends

Do not use them when one team owns the whole front end, when the apps always deploy together anyway, or when you want the simplest thing that works. A single app with feature folders is faster to build, easier to debug and cheaper to run. Micro-frontends pay off when separate teams need to ship on their own schedule, and even then the boundaries have to be enforced, as they are here.

## Why not Next.js

Runtime composition of separately deployed apps depends on module federation, which does not fit how Next.js owns bundling and server rendering. Multi-Zones split a site by route, with no in-page composition such as a separate header app. The cost is the lack of SSR and SEO. Details, and what would change the choice, are in [ADR 0002](./docs/adr/0002-no-nextjs.md).

## Decisions

| ADR                                                            | Topic                                            |
| -------------------------------------------------------------- | ------------------------------------------------ |
| [0001](./docs/adr/0001-module-federation-over-alternatives.md) | Module Federation 2.0 over the alternatives      |
| [0002](./docs/adr/0002-no-nextjs.md)                           | No Next.js, a client-side SPA                    |
| [0003](./docs/adr/0003-state-sharing-between-remotes.md)       | State sharing between remotes, with measurements |
| [0004](./docs/adr/0004-events-and-url-as-contracts.md)         | Events and URL params as contracts               |
| [0005](./docs/adr/0005-sentry-in-federated-apps.md)            | Sentry in federated apps                         |

The nineteen decisions and their decision log are in [design.md](./openspec/changes/build-marketplace/design.md). Pinned versions and compatibility findings are in [docs/stack-verification.md](./docs/stack-verification.md).

## How it was built

The project was built by an AI agent working one step at a time under human review, from a written spec in [`openspec/`](./openspec/README.md). The agent could create a branch but not stage, commit or push. After each step it ran the checks, wrote a report and stopped, and a person reviewed the diff and made the commit. A Stop hook ran the lint, typecheck, test and build scripts before the agent could finish a turn. The rules are in [`openspec/WORKFLOW.md`](./openspec/WORKFLOW.md) and the task list with its evidence is in [`tasks.md`](./openspec/changes/build-marketplace/tasks.md).

## Future ideas

Not built, on purpose: SSR or server-side composition, a real backend, publishing `@mp/ui` and `@mp/contracts` to a registry, a Native Federation or Web Components remote, canary releases with a percentage-based `remotes.json`, performance budgets per remote in CI, contract tests against a real API, visual regression tests.

## License

MIT. See [LICENSE](./LICENSE).
