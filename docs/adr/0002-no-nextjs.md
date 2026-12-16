# ADR 0002: No Next.js, a client-side SPA

- Status: accepted (Step 0)
- Decision: [design.md D5](../../openspec/changes/build-marketplace/design.md)

## Context

Next.js is the default choice for many React projects, so a reader will ask why it is not used here. The project composes separately deployed apps inside one page at runtime. That depends on how the bundler treats modules, and Next.js controls bundling and server rendering itself.

## Decision

The four apps are React single-page apps built with Rsbuild and served as static files. There is no server rendering, so no SEO. This is a deliberate limitation, listed in the README.

## Why

1. **Runtime module loading is the thing being demonstrated.** The Module Federation plugin for Next.js does not support the App Router and its support is ending (the project's design rationale). This claim was **not re-verified** in Step 0 ([stack-verification.md](../stack-verification.md) lists D5 as "not checked"), so check the current state of the plugin before relying on it. Federation also conflicts with how Next.js owns bundling and SSR.
2. **The alternative is route-level composition.** Next.js Multi-Zones and `@vercel/microfrontends` split an app by route, and each route is a whole Next.js app. They work with the App Router, but there is no in-page composition: a header from one team cannot sit inside a page from another. The horizontal split (`header`) would not be possible.
3. **No backend.** The API is mocked in the browser with MSW, so there is nothing for a server to render from.

## Consequences

- No SSR, no SEO, no server components. First paint waits for JavaScript. The pages are not indexable by crawlers that do not run JavaScript.
- Hosting is static (Cloudflare Pages, four projects).
- Routing is React Router, owned by the shell.

## What would change this

If SEO becomes a goal, compare two designs before adding a framework: server-side composition (edge includes of server-rendered fragments) and Next.js Multi-Zones. Both give up part of what this project shows, and both need a server.
