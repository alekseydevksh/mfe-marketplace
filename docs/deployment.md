# Deployment

The demo runs as **four Cloudflare Pages projects**, one per app (design.md D18). Each project
builds and deploys on its own, so redeploying the catalog does not rebuild or redeploy the shell,
the header or the cart. The shell finds the remotes at runtime through `remotes.json`
(design.md 3.4), not through anything compiled into its JavaScript.

## Projects

Create the four projects once (human task H4): **Workers & Pages > Create > Pages > Connect to Git**,
repository `mfe-marketplace`, production branch `main`. Use the same settings for all four except
the values in the table. Keep the root directory empty (the repository root): the apps depend on
workspace packages.

| Project (suggested name) | Build command                                                       | Build output directory |
| ------------------------ | ------------------------------------------------------------------- | ---------------------- |
| `mp-shell`               | `pnpm install --frozen-lockfile && pnpm --filter @mp/shell build`   | `apps/shell/dist`      |
| `mp-header`              | `pnpm install --frozen-lockfile && pnpm --filter @mp/header build`  | `apps/header/dist`     |
| `mp-catalog`             | `pnpm install --frozen-lockfile && pnpm --filter @mp/catalog build` | `apps/catalog/dist`    |
| `mp-cart`                | `pnpm install --frozen-lockfile && pnpm --filter @mp/cart build`    | `apps/cart/dist`       |

Each build also runs `write-meta` (writes `meta.json`, shown on `/about`). Set `NODE_VERSION` to
the version in `.nvmrc` in every project. Pages reads pnpm from the `packageManager` field.

To build only what changed, add a **build watch path** per project: `apps/<name>/*`,
`packages/*` and `pnpm-lock.yaml`. A change under `apps/catalog` then triggers the catalog project
only. A change in a shared package (`@mp/ui`, `@mp/contracts`) triggers every app, which is
correct: each app bundles its own copy (design.md 6.1).

## Environment variables

Set them in each Pages project (**Settings > Variables and Secrets**) for the Production
environment. Nothing below is a secret except the Sentry token, which is not needed to deploy.
No token or DSN is committed to the repository.

| Variable                                                     | Project               | Value                                                                                                                                                                                                                                                                                              |
| ------------------------------------------------------------ | --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PUBLIC_ASSET_PREFIX`                                        | header, catalog, cart | The project's own URL with a trailing slash, for example `https://mp-catalog.pages.dev/`. **Required**: without it the manifest has a relative `publicPath` and the shell asks its own origin for the remote's JavaScript (design.md 7, item 11). The build warns when it is missing.              |
| `REMOTE_HEADER_URL`, `REMOTE_CATALOG_URL`, `REMOTE_CART_URL` | shell                 | The base URL of each deployed remote, for example `https://mp-catalog.pages.dev`. All three or none (see below).                                                                                                                                                                                   |
| `PUBLIC_ENABLE_MOCKS`                                        | shell                 | `true`. The demo has no backend; MSW answers the API in the browser.                                                                                                                                                                                                                               |
| `PUBLIC_SENTRY_DSN`                                          | shell                 | Optional. Empty means Sentry is a no-op.                                                                                                                                                                                                                                                           |
| `PUBLIC_SENTRY_ENV`                                          | shell                 | `demo`                                                                                                                                                                                                                                                                                             |
| `PUBLIC_ENABLE_DEBUG`                                        | shell                 | Leave unset in production (it shows the crash buttons on `/about`).                                                                                                                                                                                                                                |
| `PUBLIC_APP_VERSION`, `PUBLIC_GIT_SHA`                       | any                   | Optional. The build reads `PUBLIC_GIT_SHA`, then `GITHUB_SHA`, then `git`. Pages sets none of the first two, so the SHA comes from `git` in the build checkout, or shows `unknown` if the checkout has no history. Set `PUBLIC_GIT_SHA` to `$CF_PAGES_COMMIT_SHA` in the build command if it does. |
| `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT`          | CI only               | Source map upload (see `docs/adr/0005-sentry-in-federated-apps.md`). Never put them in a Pages project that builds pull request previews.                                                                                                                                                          |

## How the shell gets its remotes

`apps/shell/public/remotes.json` holds the **development** registry (`localhost:3001` to
`3003`). When the shell build runs with `REMOTE_*_URL` set, `scripts/write-remotes.mjs` replaces
`dist/remotes.json` with the production registry:

```json
{
  "header": { "manifest": "https://mp-header.pages.dev/mf-manifest.json" },
  "catalog": { "manifest": "https://mp-catalog.pages.dev/mf-manifest.json" },
  "cart": { "manifest": "https://mp-cart.pages.dev/mf-manifest.json" }
}
```

- None set (local, CI, e2e): the development file stays. Nothing changes.
- Some set: the build fails and names the missing variables.
- Values must be absolute `https` URLs (`http` only for `localhost`). A trailing slash is dropped and a sub-path is kept.
- The URLs are not part of any JavaScript bundle. Changing one means editing a variable and
  redeploying the shell's static files.

## Headers and the SPA fallback

Each app ships `public/_headers` and `public/static/404.html`, which Pages reads from the
build output. They are Cloudflare-specific (the cost noted in D18).

| What                                                                                                                   | Header                                               | Why                                                                                                                                                                             |
| ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Every remote file                                                                                                      | `Access-Control-Allow-Origin: *`                     | The shell on another origin loads the remote's manifest and JavaScript (gotcha 4).                                                                                              |
| `/static/*` (hashed)                                                                                                   | `Cache-Control: public, max-age=31536000, immutable` | The file name changes whenever the content changes.                                                                                                                             |
| `mf-manifest.json`, `mf-stats.json`, `meta.json`, `mockServiceWorker.js`, `index.html`, and the shell's `remotes.json` | `Cache-Control: no-cache`                            | A cached manifest or registry makes the shell load a stale remote after a deploy (gotcha 5).                                                                                    |
| Missing file under `/static/`                                                                                          | `static/404.html`                                    | Answers a real 404. Without it Pages would return `index.html` with status 200 (and `immutable`) for a stale hashed chunk after a deploy.                                       |
| Deep links such as `/catalog` and `/cart`                                                                              | none                                                 | With no top-level `404.html`, Pages itself answers unknown paths with `index.html` and status 200 (gotcha 8). A `_redirects` rule is not used: redirects win over a `404.html`. |

Pages joins the values of **every** matching rule for the same header, so `Cache-Control` is
set per exact path and never on `/*`. A catch-all would be merged with `immutable` into a
contradictory value. `packages/config/src/deploy-files.test.ts` checks these rules. A deep link
such as `/catalog` is answered with `index.html` without a `Cache-Control` rule, so Pages applies
its default, which revalidates.

## Verify independent deploys (human, after the first deploy)

1. Open `https://<shell>/about`. Note the version and build time of each row.
2. Change something visible in the catalog (a bump of its version through a changeset, or any
   code change under `apps/catalog`) and merge to `main`.
3. In the Pages dashboard, only `mp-catalog` starts a deployment. The other three show no new one.
4. Reload `/about`. Only the catalog row has a new version and build time. The shell row is
   unchanged.

## Roll back one remote

Open the remote's project, **Deployments**, pick the previous successful production deployment,
and choose **Rollback to this deployment**. Reload the shell: it fetches the (no-cache) manifest and
loads the old build. The shell and the other remotes are not touched. To point the shell at a
different remote URL instead (for example a preview deployment), edit `REMOTE_<NAME>_URL` in the
shell project and redeploy the shell.

## Check the production build locally

This is the same check that was run for Step 21. It needs no Cloudflare account.

```sh
export PUBLIC_ENABLE_MOCKS=true
PUBLIC_ASSET_PREFIX=http://localhost:4001/ pnpm --filter @mp/header build
PUBLIC_ASSET_PREFIX=http://localhost:4002/ pnpm --filter @mp/catalog build
PUBLIC_ASSET_PREFIX=http://localhost:4003/ pnpm --filter @mp/cart build
REMOTE_HEADER_URL=http://localhost:4001 REMOTE_CATALOG_URL=http://localhost:4002 \
  REMOTE_CART_URL=http://localhost:4003 pnpm --filter @mp/shell build
```

Serve each `apps/<name>/dist` on its port with any static server that applies `_headers` and
`static/404.html` (preview servers such as `rsbuild preview` ignore them), then open the shell
(port 4000) and `/about`. Never mix development and production builds (gotcha 12).
