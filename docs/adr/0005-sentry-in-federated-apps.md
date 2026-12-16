# ADR 0005: Sentry in federated apps

- Status: accepted (Step 17)
- Decision: [design.md D14](../../openspec/changes/build-marketplace/design.md), section 6.5

## Context

Four apps share one page. If every remote called `Sentry.init`, the SDK instances would fight over the global hub, handlers and breadcrumbs. We still want to know which remote an error came from and which version of it ran.

## Decision

1. **One `Sentry.init`, in the shell** (`apps/shell/src/observability/sentry.ts`). Remotes do not depend on `@sentry/react`.
2. **No DSN, no Sentry.** With an empty `PUBLIC_SENTRY_DSN`, `initSentry` returns before the SDK is touched. `captureException` and `addBreadcrumb` then do nothing.
3. **Tags per remote.** `RemoteBoundary` reports every error it catches (render errors and load errors) with the tags `remote`, `remote_version`, `module` and `error_kind` (`render` or `load`). The version is read once per remote from `meta.json` next to its `mf-manifest.json` and cached. If the file is missing, the tag is `unknown`. (`meta.json` is written by Step 18, so the tag is `unknown` until then.)
4. **Contract violations are breadcrumbs.** `setupContracts` adds a `contracts` breadcrumb with the event name, direction and reason. The payload is not attached, because it may hold PII. `@mp/contracts` itself has no Sentry dependency.
5. **PII scrubbing in two layers.** `dataCollection` is set to `{ userInfo: false, cookies: false, httpBodies: [] }`. `beforeSend`, `beforeBreadcrumb` and `beforeSendSpan` then replace any field whose name contains `email` or `address` (any depth, JSON strings included), remove emails from free text (messages, exception text, URLs, headers, tags, span names and attributes, also URL-encoded) and drop the user object and cookies. In SDK 11 spans are streamed, so `beforeSendTransaction` does not exist; `beforeSendSpan` is the hook for sampled traces.
6. **Release and sampling.** Release is `shell@<version>` and is left out when the version is unknown. Traces are sampled at 10 percent, errors at 100 percent.
7. **Source maps per app, matched by debug ID, never published.** A production build emits hidden source maps (`output.sourceMap.js = 'hidden-source-map'`, no `sourceMappingURL` comment) only with `PUBLIC_SOURCE_MAPS=true`, so a normal build, the e2e build and the deploy build leave no maps in `dist/`. `scripts/sentry-upload.mjs` runs `sentry-cli sourcemaps inject` and `upload` for each app and deletes the `.map` files in every path: after success, after a failed upload and when it skips for missing credentials (`--keep-maps` and `--dry-run` keep them). Only the shell gets a `--release`. Remotes match by debug ID alone, so a remote can be redeployed without touching a release name.
8. **Debug crashes.** Each remote exposes `./DebugCrash` only in a build with `PUBLIC_ENABLE_DEBUG=true` (`debugCrashExposes` in `@mp/config`). `/about` shows the buttons only when the shell was built with the same flag. Remotes read their own environment, so set the variable in the terminal for all of them: `PUBLIC_ENABLE_DEBUG=true pnpm dev`. A `.env` file in `apps/shell` is not read by the remotes.
9. **Remote versions are cached with a TTL.** `remote_version` is cached for 10 minutes. `unknown` is kept for 5 seconds only, so a burst of errors from a down remote shares one lookup and a recovered or redeployed remote is read again. The same error is reported once, and a missing `DebugCrash` module is not reported.

## Differences from the plan, found in the current docs

- `@sentry/react` 11 removed `sendDefaultPii`. Its replacement `dataCollection` **collects everything when unset**, so we set it explicitly (decision 5).
- In v11 tracing uses span streaming. We only set `tracesSampleRate`; no custom span hooks are used.
- `sentry-cli` 4.8.0 prints `sentry sourcemap` in its help, but `sourcemaps` is an alias and works.

## Verification record (item 17.6)

| Check                                                                        | Result                                                                                                                                                                                               |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sentry-cli sourcemaps inject` on production builds of all four apps         | Ran. Every JS file got a `//# debugId=` comment and every map a `debug_id` field (53 files in total).                                                                                                |
| Hidden source maps in production builds                                      | Ran. `.map` files exist and the JS has no `sourceMappingURL`.                                                                                                                                        |
| `sentry-cli sourcemaps upload` with the stored login of a human account      | Ran (2026-12-16): 8 shell, 11 header, 16 catalog and 18 cart files uploaded, and the `.map` files were removed from `dist/`.                                                                         |
| `sentry-cli sourcemaps upload` with `SENTRY_AUTH_TOKEN` (the CI path)        | **Not run.** `sentry-cli` preferred the stored login (`Detected SENTRY_AUTH_TOKEN env var but using stored login`). Run once with `SENTRY_FORCE_ENV_TOKEN=1` to prove the token.                     |
| A crash in the catalog debug component, production build, arriving in Sentry | Ran (2026-12-16). The stack is readable: `src/exposes/debug-crash.tsx:6:13` with the source lines. Tags: `remote=catalog`, `module=catalog/DebugCrash`, `error_kind=render`, `remote_version=0.0.0`. |

`remote_version` was `unknown` in the earlier dev run (Step 17) and is `0.0.0` here: the tag comes from the remote's `meta.json`, which `pnpm build` writes (Step 18) and `pnpm dev` does not. The tag works; it only has a value for built remotes.

## Consequences

- Injecting debug IDs changes the content of the JS files after the build. File names stay the same, because the hash is computed before injection. Module Federation manifests do not carry file hashes, so the manifest stays valid. Run the upload script after `PUBLIC_SOURCE_MAPS=true pnpm build` and before deploy. Turborepo does not hash `.env` files: use `pnpm build --force` or set the variables in the terminal, or a cached build without them can be restored.
- Every event carries the release `shell@<version>`, including events from remote code, because only the shell initializes Sentry. Remotes are symbolicated by debug ID, not by release. The tag `remote_version` is the only reliable version of the remote that failed: filter and group by it, not by release.
- `meta.json` fetches happen only after an error, so they cost nothing on the happy path.
- Name-based scrubbing is best effort. New PII fields need new patterns in `scrub.ts`.

## Revisit when

Remotes are embedded in hosts that run their own Sentry setup (D14).

## Environment variables

| Variable                                            | Used by            | Meaning                                    |
| --------------------------------------------------- | ------------------ | ------------------------------------------ |
| `PUBLIC_SENTRY_DSN`                                 | shell (build time) | Empty: Sentry is off                       |
| `PUBLIC_SENTRY_ENV`                                 | shell              | `development` or `demo`                    |
| `PUBLIC_ENABLE_DEBUG`                               | shell              | `true` shows the crash buttons on `/about` |
| `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` | upload script (CI) | Never committed                            |
