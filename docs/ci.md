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

Later steps add the `e2e` job (Step 20).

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

## Branch protection (human task H2)

Do this once, after the first green run of `verify`. In GitHub:
**Settings > Branches > Add branch ruleset** (or classic rule) for `main`:

- [ ] Require a pull request before merging (no direct pushes to `main`).
- [ ] Require status checks to pass before merging. Required checks: `verify` and `changeset`.
- [ ] Require branches to be up to date before merging.
- [ ] Block force pushes.
- [ ] Restrict deletions.

When Step 20 lands, add `e2e` to the
required checks.
