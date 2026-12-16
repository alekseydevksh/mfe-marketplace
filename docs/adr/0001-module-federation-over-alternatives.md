# ADR 0001: Module Federation 2.0 over the alternatives

- Status: accepted (Step 0, in use since Step 7)
- Decision: [design.md D3, D4 and D7](../../openspec/changes/build-marketplace/design.md)

## Context

The project must show independent builds and deploys: updating one app must not rebuild or redeploy the others. The apps share one page, so something has to compose them in the browser. The choices are a build-time composition (npm packages), a runtime composition (federation, import maps, single-spa), or isolation by the platform (iframes, Web Components).

## Decision

1. **Module Federation 2.0** composes the apps at runtime. The shell is the host. `header`, `catalog` and `cart` are remotes that expose modules (`./Header`, `./Routes`, `./CartService`, `./mocks`).
2. **Rsbuild (Rspack)** builds every app, with `@module-federation/rsbuild-plugin`.
3. **No static remotes in the shell build.** The shell fetches `remotes.json` at startup and registers the remotes with the runtime API (`registerRemotes`, `loadRemote`). Changing or rolling back a remote is a file edit, not a shell rebuild.
4. `react`, `react-dom`, `react-router` and `msw` are shared singletons. Everything else is bundled per remote on purpose (see [ADR 0003](./0003-state-sharing-between-remotes.md)).
5. Every app uses the async bootstrap pattern (`index.ts` only does `import('./bootstrap')`).

## Alternatives

| Option                                  | Why not                                                                                                                |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Build-time npm packages                 | Not independent: every change rebuilds and redeploys the shell.                                                        |
| single-spa                              | An orchestrator for mixed frameworks. More ceremony than needed for four React apps.                                   |
| Native Federation (ESM, import maps)    | Bundler-agnostic, but a smaller ecosystem for React and Rspack.                                                        |
| iframes                                 | Strong isolation, poor UX: separate scroll and focus, no shared routing, no shared singletons.                         |
| Web Components                          | Framework-agnostic, awkward for routing and for sharing React state.                                                   |
| Server-side composition (SSI or ESI)    | Needs a server. The project is static hosting only.                                                                    |
| Webpack 5 or Vite instead of Rsbuild    | Webpack is slower with more configuration. Vite federation support is less mature. Rsbuild has first-class federation. |
| Static remote URLs baked into the build | Types are generated for free, but every URL change rebuilds the shell. That defeats the point of the demo.             |

## Consequences

- **Gain:** a real independent deploy. A comment-only change to the catalog redeployed `mp-catalog` only, and `/about` showed a new build for that row alone (see [deployment.md](../deployment.md)).
- **Cost: configuration.** Shared-dependency rules, an absolute `PUBLIC_ASSET_PREFIX` per production remote, CORS allowlists and cache headers all have to be right. The failure modes are listed in `design.md` section 7 (16 items, each found by running the stack).
- **Cost: no generated types.** With a dynamic `remotes.json` the host cannot use generated remote types, so `@mp/contracts/remotes` holds hand-written types and the shell checks the module shape at load time.
- **Cost: version coupling.** All apps must use the same React major, and `react-router` is a singleton.
- Federation tooling is a moving target. The exact versions are pinned in [stack-verification.md](../stack-verification.md).

## Revisit when

SSR or SEO becomes a requirement, the federation tooling stops being maintained, or type drift between remotes starts to hurt (then add the federation type-generation plugin as an additional check).
