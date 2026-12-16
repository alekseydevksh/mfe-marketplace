# CI

Every pull request and every push to `main` is checked by GitHub Actions
(`.github/workflows/ci.yml`). CI runs the same commands as a developer, so
"green locally" and "green in CI" mean the same thing.

## What CI does

One job, `verify`, runs in this order and fails on the first non-zero exit:

1. `pnpm install --frozen-lockfile`
2. `pnpm format:check`
3. `pnpm lint`
4. `pnpm typecheck`
5. `pnpm test`
6. `pnpm build`
7. `pnpm lint:boundaries-check` (proves the boundary lint rules fire, see `docs/boundaries.md`)

Details:

- **Triggers**: `pull_request` and `push` to `main`.
- **Concurrency**: a newer run on the same PR or branch cancels the older one.
- **Permissions**: `contents: read` only. The workflow uses no secrets, so pull
  requests from forks cannot read any.
- **Versions**: Node comes from `.nvmrc`, pnpm from the `packageManager` field
  in `package.json`. The pnpm store is cached through `actions/setup-node`.
- **Build info**: `PUBLIC_GIT_SHA` is the PR head commit, not the synthetic
  merge commit.
- **Pinned actions**: third-party actions use a major version tag
  (`actions/checkout@v7`, `actions/setup-node@v7`, `pnpm/action-setup@v6`).
  Dependabot proposes updates.
- **Dependabot** (`.github/dependabot.yml`): npm and GitHub Actions, weekly,
  grouped. Its pull requests go through the same checks.

A second job, `changeset`, runs on pull requests only. It runs
`pnpm changeset status --since=origin/<base>` and fails when a file inside an
app or a package changed without a changeset. Docs, CI and root config are
outside the packages, so they need none (see `docs/versioning.md`).

A third job, `e2e`, runs the Playwright suite against production builds (see
[End-to-end tests](#end-to-end-tests)). It is a new required check (human task, see below).

## End-to-end tests

The `e2e` job proves that the composed system works: four production builds, a real browser,
mocks on. Steps: install, install Chromium, `pnpm e2e:build`, `pnpm e2e`. When a test fails the
job uploads `e2e/playwright-report/` and `e2e/test-results/` (traces) as the `playwright-report`
artifact for 7 days.

How it works (the code is in `e2e/`):

- `pnpm e2e:build` builds each app with `PUBLIC_ASSET_PREFIX` set to its own origin (a remote needs
  an absolute prefix) and `PUBLIC_ENABLE_MOCKS=true`, then copies each `dist/` to `e2e/.build/<app>`.
  It builds the catalog twice: the second copy, version `9.9.9`, is the "independently deployed" catalog.
- `pnpm e2e` starts one small static server per build (`e2e/scripts/serve.mjs`) on the fixed ports
  3000 (shell), 3001 (header), 3002 (catalog), 3003 (cart), 3012 (second catalog) and 3021, 3022
  (header and catalog switch servers, which a test can turn off to simulate an outage), then runs
  the tests in Chromium. The ports are the dev ports, so stop `pnpm dev` first.
- The servers send CORS headers, `no-cache` for `remotes.json`, manifests and HTML, and immutable
  caching for hashed assets, like the production host.
- Tests are named after the spec scenario they cover (`<spec>: <scenario>`).

Run it locally:

```sh
pnpm install
pnpm --filter @mp/e2e exec playwright install chromium   # once
pnpm e2e:build
pnpm e2e
pnpm --filter @mp/e2e exec playwright show-report        # after a failure
```

Deployment is documented in [deployment.md](deployment.md).

## Reproduce CI locally

```sh
pnpm install --frozen-lockfile
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm lint:boundaries-check
```

For the `e2e` job see [End-to-end tests](#end-to-end-tests).

## Branch protection (human task H2)

Do this once, after the first green run of `verify`. In GitHub:
**Settings > Branches > Add branch ruleset** (or classic rule) for `main`:

- [ ] Require a pull request before merging (no direct pushes to `main`).
- [ ] Require status checks to pass before merging. Required checks: `verify`, `changeset` and `e2e`.
- [ ] Require branches to be up to date before merging.
- [ ] Block force pushes.
- [ ] Restrict deletions.

`e2e` exists since Step 20. GitHub lists a check only after it has run once, so add it to the
required checks after the first run of this pull request.
