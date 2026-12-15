# Versioning

Every app and package has its own version, managed with [Changesets](https://github.com/changesets/changesets)
(design.md D15). Nothing is published: all packages are `private`, and Changesets only bumps
versions and writes changelogs (`"privatePackages": { "version": true, "tag": false }` in
`.changeset/config.json`).

`@mp/e2e` (the Playwright suite) is the one workspace package that is not versioned: it is listed
under `ignore` in `.changeset/config.json`, so a change to the tests needs no changeset.

## Why

- An explicit, reviewable record of what changed in each app or package, and by how much.
- Contract changes (`@mp/contracts`) are visible as version bumps.
- The app version feeds `meta.json`, the About page and the Sentry `remote_version` tag, so a
  redeploy of one remote is visible without touching the others.

## Adding a changeset

```sh
pnpm changeset
```

Pick the packages you changed, the bump type and write one sentence for the changelog. Commit the
new file in `.changeset/` with your change.

| Bump    | Use for                                                           |
| ------- | ----------------------------------------------------------------- |
| `patch` | fixes, small internal changes                                     |
| `minor` | new behavior that does not break users of the app or package      |
| `major` | breaking change, for example an incompatible `@mp/contracts` edit |

A change inside an app or package that needs no release (for example a test-only change) takes an
empty changeset: `pnpm changeset --empty`.

Documentation, CI and root configuration are not packages. A pull request that only touches them
needs no changeset.

## CI check

The `changeset` job in `.github/workflows/ci.yml` runs on pull requests:
`pnpm changeset status --since=origin/<base branch>`. It fails when a file inside `apps/*` or
`packages/*` changed and the pull request has no changeset.

## Releasing a version

```sh
pnpm version-packages   # changeset version: bumps package.json, writes CHANGELOG.md, removes the changesets
pnpm build              # each app writes dist/meta.json with the new version
```

Commit the result. No tags are created (`"tag": false`).

## How the version reaches the running app

1. `defineMfeConfig` (`@mp/config`) reads `version` from the app's `package.json` and defines
   `import.meta.env.PUBLIC_APP_VERSION` in the bundle. `PUBLIC_APP_VERSION` and `PUBLIC_GIT_SHA`
   in the environment win, so CI can set both.
2. After `rsbuild build`, `scripts/write-meta.mjs` writes `dist/meta.json` with the same rules:

   ```json
   {
     "name": "catalog",
     "version": "0.1.0",
     "gitSha": "abc1234",
     "builtAt": "2026-12-15T10:00:00.000Z",
     "uiVersion": "0.0.0",
     "contractsVersion": "0.0.0"
   }
   ```

   `uiVersion` and `contractsVersion` are the workspace versions the app bundled. Each remote
   bundles its own copy of `@mp/ui` (design.md D16), so a remote that was not rebuilt after a
   `@mp/ui` change shows an older version here. That is the point of showing it.

3. The shell's `/about` page reads `remotes.json`, then `meta.json` next to each remote's
   manifest and `/meta.json` of the shell itself. An app whose file cannot be read shows
   `unavailable`, and the other rows are not affected.
4. `RemoteBoundary` tags Sentry errors with `remote_version` from the same file (Step 17).

`meta.json` is not cached by the shell (`cache: 'no-store'`), so a redeploy shows on the next reload.

## Known limitation: Turborepo cache

`meta.json` is written inside the cached `build` task, so a cache hit restores the old `builtAt`
and git SHA. In CI `PUBLIC_GIT_SHA` is set per commit and is part of the cache key, so a new commit
always rebuilds. Locally, without `PUBLIC_GIT_SHA`, use `pnpm build --force` to refresh them.
