# Project: mfe-marketplace

## Purpose

A small marketplace storefront built as micro-frontends. It shows how micro-frontends work in a real-world setup, in a public repository: independent builds and deploys, runtime composition with Module Federation 2.0, enforced boundaries and validated contracts between apps, resilience when a remote fails, per-remote observability, and an honest write-up of trade-offs.

## Audience

- **Readers**: read the README, the ADRs and the live demo.
- **AI agent**: implements the project step by step under human review, using this folder as its brief.

## Goals

- Independent deployability: update one remote without rebuilding or redeploying the shell.
- Both kinds of split: horizontal (`header`) and vertical (`catalog`, `cart`).
- Enforced boundaries (lint) and runtime-validated contracts (Zod events, URL params).
- State design across micro-frontends, with a measured comparison of the alternatives.
- Resilience: any remote can fail and the rest keeps working.
- Per-remote observability and visible build info.
- A spec-first development process: AI agent in a human-reviewed loop, every change checked by CI.

## Non-goals

- No SSR or SEO. This is a client-side SPA, documented as a deliberate limitation.
- No real backend, database, authentication or payments. The API is mocked with MSW, including in the deployed demo.
- No Next.js, no other UI frameworks, no Storybook.

## Success criteria

- All steps in `tasks.md` are ticked and each was committed by the human after review.
- CI is green on `main`. Every pull request is checked automatically.
- A reader understands the architecture and the trade-offs from the README in five minutes.
- Redeploying one remote on the live demo does not redeploy the others.

## Tech stack (summary; reasons are in design.md section 2)

| Layer | Choice | Decision |
|---|---|---|
| Monorepo | pnpm workspaces + Turborepo | D2 |
| Composition | Module Federation 2.0, runtime registry (`remotes.json`) | D3, D7 |
| Bundler | Rsbuild (Rspack) | D4 |
| UI and routing | React, React Router (shell-owned) | D5, D6 |
| Cross-app contracts | Typed events + URL params, validated with Zod | D8, D9 |
| State | TanStack Query and Zustand, per remote | D10, D11 |
| Boundaries | ESLint boundaries | D12 |
| Mocking | MSW | D13 |
| Observability | Sentry (single init in shell, tags per remote) | D14 |
| Versioning | Changesets | D15 |
| Styling | CSS Modules + design tokens in `@mp/ui` | D16 |
| Tests | Vitest, Testing Library, Playwright | D17 |
| CI and hosting | GitHub Actions, Cloudflare Pages | D18 |
| Process | Human-reviewed AI loop, human commits | D19 |

## Conventions

- Repository `mfe-marketplace`, package scope `@mp/*`, dev ports 3000 (shell), 3001 (header), 3002 (catalog), 3003 (cart).
- Language: code, docs, commits and PR text in English.
- Commits: Conventional Commits, scope is the app or package.
- Branching: short-lived branch per step `step/NN-slug`, one pull request per step, squash or rebase merge into `main`. The agent creates the step branch; the human commits and pushes.
- Money is stored as integer cents.
- Dates in ISO 8601.

## Glossary

- **Host / shell**: the app that owns the page, router and layout, and loads remotes at runtime.
- **Remote**: an independently built and deployed app that exposes modules to the host.
- **Expose**: a module a remote makes available (for example `./Routes`).
- **Shared (singleton)**: a dependency loaded once and used by host and all remotes.
- **Manifest**: `mf-manifest.json`, the file that describes a remote's exposed modules and assets.
- **Horizontal split**: parts of one page owned by different apps (for example the header).
- **Vertical split**: an app owns a whole domain or set of pages (for example the catalog).
- **Headless remote**: a remote with logic and no UI, loaded for its behavior (`cart/CartService`).
- **Contract**: a versioned, validated agreement between apps (an event payload, a URL param).
- **Step**: one unit of work in `tasks.md` that ends with a report and a human commit.
