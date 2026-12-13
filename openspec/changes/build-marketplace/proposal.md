# Proposal: build-marketplace

## Why

This project shows how micro-frontends work in a real-world setup: independent deploys, enforced boundaries, cross-app contracts, resilience and per-app observability. It is a small but complete marketplace with real architectural decisions, measured trade-offs and a public live demo.

The project is built through a spec-first, human-reviewed workflow with automatic checks on every pull request, so decisions stay traceable and quality gates stay in place.

## What changes

A new repository `mfe-marketplace` is created from scratch containing:

- A pnpm + Turborepo monorepo with four apps (`shell`, `header`, `catalog`, `cart`) and three packages (`@mp/ui`, `@mp/contracts`, `@mp/config`).
- Runtime composition with Module Federation 2.0 and a runtime remote registry.
- A mocked API with MSW, working locally and in the deployed demo.
- Boundary enforcement (ESLint), runtime-validated contracts (Zod), resilience (`RemoteBoundary`), observability (Sentry), versioning (Changesets).
- Unit, component and end-to-end tests, and GitHub Actions CI checking every pull request.
- Independent deployment of each app to Cloudflare Pages.
- Documentation: README, ADRs, deployment and CI guides.

## Scope

In scope: everything listed under "What changes", implemented step by step as described in `tasks.md`.

Out of scope (see also `project.md` non-goals):

- SSR and SEO, server-side composition
- Real backend, authentication, payments
- Storybook and visual regression
- Contract testing against a real API (Pact)
- Publishing `@mp/ui` and `@mp/contracts` to a registry
- Native Federation or Web Components variants of a remote
- Canary releases through a percentage-based `remotes.json`
- Per-remote performance budgets enforced in CI

These appear in the README as "future ideas".

## Impact

- New repository, no existing code is affected.
- Requires a GitHub repository, four Cloudflare Pages projects and (optionally) a Sentry project. The agent cannot create these; they are listed under "Human-only tasks" in `tasks.md`.

## Risks

- Module Federation tooling changes fast. Mitigation: Step 0 verifies versions and compatibility before any product code.
- Scope creep. Mitigation: one step at a time, explicit non-goals, ask before adding dependencies.
- Duplicated libraries and version drift between remotes are real costs of the chosen design. They are documented trade-offs, not bugs, and Step 19 measures them.
- AI-generated code may look right and be wrong. Mitigation: human review of every step, CI, e2e tests and the rule that boxes are ticked only after verification.
