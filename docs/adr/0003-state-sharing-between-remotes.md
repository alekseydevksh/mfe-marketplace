# ADR 0003: State sharing between remotes

- Status: accepted (Step 19)
- Decision: [design.md D10](../../openspec/changes/build-marketplace/design.md), section 6.3 (confirmed, unchanged)

## Context

Server state (TanStack Query) and client state (Zustand) can be handled in two ways in a federated app:

- **Variant 2, per remote (the main implementation).** Each remote bundles its own `@tanstack/react-query` and `zustand`, owns its `QueryClient` and its stores, and tells the others about changes only through typed events (`cart:updated`).
- **Variant 1, shared.** `@tanstack/react-query` and `zustand` are Module Federation singletons. The shell owns one `QueryClient` for every remote. The cart store is exposed by the cart remote (`cart/CartStore`) and read by the header badge.

Step 19 built variant 1 on a throwaway branch (`experiment/shared-state`, pushed, never merged) and measured both.

## How it was measured

- Production builds of all four apps, served on ports 4000 to 4003 with `PUBLIC_ASSET_PREFIX` set per app and mocks on. The variant 1 build contained a Sentry DSN from the local environment, so the browser blocked every Sentry request (`Network.setBlockedURLs`). The raw result lists that blocked request (49 requests), and the table leaves it out.
- Headless Chromium (Chrome DevTools Protocol), page `/catalog`, 6 seconds after navigation. Every JavaScript file the page requested was downloaded again and gzipped (the preview server does not compress). Source maps and the MSW worker file are not counted.
- Variant 2 is the code of `main` before this step (built from `git archive HEAD`). Variant 1 is the experiment branch.
- Scripts and raw results: `experiments/step-19/` on the branch `experiment/shared-state`.

## Results

| Measure (page `/catalog`)                       | Variant 2: per remote | Variant 1: shared                                       |
| ----------------------------------------------- | --------------------- | ------------------------------------------------------- |
| JavaScript, gzip, all apps                      | 607,157 B             | 613,440 B (+1.0 percent)                                |
| of which shell                                  | 318,649 B             | 332,908 B (+14.3 kB)                                    |
| of which header                                 | 61,478 B              | 62,259 B (+0.8 kB)                                      |
| of which catalog                                | 163,130 B             | 153,545 B (-9.6 kB)                                     |
| of which cart                                   | 63,900 B              | 64,728 B (+0.8 kB)                                      |
| JavaScript files                                | 22                    | 26                                                      |
| All requests (without the blocked Sentry call)  | 44                    | 48                                                      |
| API requests (`products`, `categories`)         | 2                     | 2                                                       |
| Library bytes duplicated on page                | 0                     | 0                                                       |
| Places that change when the store shape changes | 1 (cart)              | 2 (cart, header); the compiler does not flag the header |

Notes on the numbers:

- **Nothing is duplicated today.** Only the catalog uses Query and only the cart uses Zustand, so variant 2 ships each library once. Sharing cannot save bytes it does not find. In variant 1 the shell now carries Query (+14 kB) and the catalog loses its copy (-10 kB), so the page gets slightly heavier. The header also had to start using Zustand to read the store (+0.8 kB).
- **Where sharing would pay off (estimate, not measured).** In variant 2 each extra remote that uses Query adds about 13.6 kB gzip, the size of Query's fallback chunk in the catalog manifest. The project has three remotes. If all three used Query, the extra cost would be about 27 kB (two extra copies). In variant 1 it would be free.
- **Requests.** The number of API requests is the same, because no two remotes ask for the same data. A shared cache starts to matter only when two remotes read the same resource.
- **Store shape.** The shared store reached the header as `unknown` in `@mp/contracts` and was cast in the header. A change such as renaming `items` is a runtime failure in the header, not a compile error. In variant 2 the header depends on the `cart:updated` payload, which is checked by Zod on emit and on receive.
- **Different Query versions.** Not run. By the Module Federation docs a singleton with a non-matching `requiredVersion` warns and the host's copy wins, so a remote would run against a version it was not built for. In variant 2 each remote runs the version it was tested with.
- **Independence of test and deploy.** In variant 1 the header only works when the shell has loaded the cart store first, so header tests need a fake store and a fake global, and the three apps must agree on the versions of two libraries on every deploy. In variant 2 the header's unit tests pass without knowing the cart exists (the 14 header tests were unchanged).

## Decision

**Keep variant 2 (D10, 6.3).** Server state in TanStack Query with one `QueryClient` per remote, client state in Zustand inside the remote that owns it, and cross-remote communication only through events and URL params.

Reasons:

1. Variant 1 gave no measurable benefit here: +1 percent JavaScript, the same requests, and nothing duplicated to remove.
2. It adds coupling that breaks the project goals. The header now depends on the cart's store shape, and the compiler cannot see it. Events are validated at the boundary, which is the point of D8.
3. A shared singleton ties the remotes to one version of each library, which weakens independent deployment (project goal).

## When shared state would be chosen

Revisit and move to variant 1 (for Query first) when at least one of these is true:

- Two or more remotes read the same server resources, and a shared cache would remove real requests or stale views of the same data.
- Three remotes use Query (the 27 kB estimate above) or more, and the duplicated bytes matter for the page budget.
- A team owns all the remotes and ships them with the shell, so version drift is not a risk.

If it happens, share only `@tanstack/react-query` with `singleton` and an exact `requiredVersion`, let the shell own the `QueryClient`, and give each remote its own default options and query keys prefixed by remote name. Do not share Zustand stores. If another remote needs cart data, add an event or a request or response event pair to `@mp/contracts`.

## Consequences

- No code of the experiment is on `main`. The branch `experiment/shared-state` stays as the record.
- `SHARED_SINGLETONS` in `@mp/config` stays `react`, `react-dom`, `react-router` and `msw` (design 6.1).

## Revisit when

A second remote starts using TanStack Query or the same API resources as the catalog.

## Appendix: raw results

The scripts and the JSON files are in `experiments/step-19/` on the branch `experiment/shared-state` (commit `50f2bb4`). The key values are repeated here, so the ADR does not depend on that branch.

| Run                   | Requests | JS files | JS gzip, bytes | Per port (4000 shell, 4001 header, 4002 catalog, 4003 cart) |
| --------------------- | -------- | -------- | -------------- | ----------------------------------------------------------- |
| Variant 2, per remote | 44       | 22       | 607,157        | 318,649 / 61,478 / 163,130 / 63,900                         |
| Variant 1, shared     | 49       | 26       | 613,440        | 332,908 / 62,259 / 153,545 / 64,728                         |

Variant 1 has 49 requests in the raw file: the 48 in the table plus the blocked Sentry request. Both API requests (`/api/products`, `/api/categories`) appear once in each run.
