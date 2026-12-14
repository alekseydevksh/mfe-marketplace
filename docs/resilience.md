# Resilience

A failing remote must never break the shell. Every remote is rendered inside `RemoteBoundary`
(`apps/shell/src/remotes/RemoteBoundary.tsx`). This page explains what the boundary does and how to
see it work.

## What the boundary does

| Situation                                                                      | Kind     | What happens                                                                                                           |
| ------------------------------------------------------------------------------ | -------- | ---------------------------------------------------------------------------------------------------------------------- |
| Manifest or script cannot be fetched, `remotes.json` is bad, remote is missing | `load`   | Retried automatically 2 times (500 ms, then 1000 ms), loading state shows meanwhile, then the fallback with **Retry**. |
| The module loads but does not match its contract (`@mp/contracts/remotes`)     | `load`   | Same as above. Checked by `assertModuleShape` in `module-shape.ts`. Not retried: a wrong shape cannot fix itself.      |
| The remote throws while rendering                                              | `render` | No automatic retry (it would throw again), fallback with **Retry** at once.                                            |
| User presses **Retry**                                                         | both     | Loads again without a page reload, with at most one quick automatic retry. A remote that is back renders normally.     |

Fallbacks are per remote (`RemoteFallback.tsx`):

- `header`: a static bar with the logo link and "Retry header" (set in `AppLayout`).
- `catalog`: "The catalog could not be loaded. Your cart and checkout still work." with Retry.
- `cart`: "The cart could not be loaded. You can keep browsing the catalog." with Retry.

Only the slot of the failing remote changes. The header, footer, toast host and the other remote keep
working.

## Why not the `errorLoadRemote` runtime hook

Module Federation offers an `errorLoadRemote` hook. It can return a fallback module, and the runtime
then continues as if the load had worked. We do not use it: the boundary would no longer see the
failure, so it could not show Retry, tell load errors from render errors, or report to Sentry with the
remote tags (Step 17). The boundary handles load failures itself.

## Try it by hand

1. Run everything: `pnpm dev`. Open <http://localhost:3000/catalog>.
2. Stop one remote: find its dev server and stop it. For example `lsof -ti :3002 | xargs kill` for the
   catalog (3001 header, 3003 cart). Stop only the remote, not the shell.
3. Reload the shell page.
   - Catalog down: the catalog area shows the friendly error after about 1.5 s. Header, footer and
     cart still work.
   - Header down: the header slot shows the static bar with "Retry header".
   - Cart down: the cart page shows its fallback, and a toast says the cart service is unavailable.
     The header badge stays at zero.
4. Start the remote again (`pnpm --filter @mp/catalog dev`) and press **Retry**. The remote renders
   without a reload.

Do not mix a development shell with a production remote (or the reverse), see `design.md` section 7,
item 12.

## Tests

`apps/shell/src/remotes/RemoteBoundary.test.tsx` and `module-shape.test.ts` cover load errors, render
errors, backoff, Retry and the module shape. The real-browser version of these scenarios is Step 20
(Playwright, blocking the catalog manifest with `page.route`).
