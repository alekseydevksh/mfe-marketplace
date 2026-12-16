# ADR 0004: Typed events and URL params as the contracts between apps

- Status: accepted (Step 4, extended in Step 22)
- Decision: [design.md D8 and D9](../../openspec/changes/build-marketplace/design.md), sections 3.6 and 3.7

## Context

The apps are built and deployed on their own, so any agreement between them can be out of date: the catalog may be redeployed while the header still runs the previous build. TypeScript types do not help across that gap, because they are gone at runtime. The apps also must not import each other (enforced by lint, see [boundaries.md](../boundaries.md)).

## Decision

Apps talk to each other in exactly three ways:

1. **Events** on `window`: `window.dispatchEvent(new CustomEvent('mp:<name>', { detail }))`. They belong to the page, not to a module instance, so they work even if two copies of a library exist.
2. **URL search params.** The catalog's `q`, `category`, `sort` and `page` are public. The header writes `q`. A link such as `/catalog?category=Books` is a contract.
3. **The shell.** It owns the router, the toast host, Sentry and the MSW worker, and it loads the other apps.

Rules for events:

- Every event has a Zod schema in `@mp/contracts` and a versioned envelope `{ v, ...payload }`.
- `emit` validates before dispatch. In development it throws. In production it calls `onInvalid` and does not dispatch.
- `on` validates on receipt. An invalid event is dropped and reported through `onInvalid`. The shell turns that into a console warning and a Sentry breadcrumb. `@mp/contracts` itself has no Sentry dependency.
- A late subscriber misses events, so a producer answers a `*-snapshot-request` event with its current state (`cart:snapshot-request`, `session:snapshot-request`).
- A breaking payload change bumps `v` and receivers accept the old and the new version for one release. Schema changes get a changeset.

Example (`catalog` to `cart` to `header`, none imports another):

```ts
// catalog: the user clicks "Add to cart"
emit('cart:add', { productId, title, unitPriceCents, imageUrl, quantity: 1 });

// cart (CartService): validates, updates its own store, answers
emit('cart:updated', { items, totalQuantity, subtotalCents });

// header: validates and shows the badge
on('cart:updated', ({ totalQuantity }) => setCount(totalQuantity));
```

The full list of events is in `design.md` 3.7. Nine events exist: `cart:add`, `cart:remove`, `cart:snapshot-request`, `cart:updated`, `ui:toast` and the four `session:*` events (Step 22).

## Alternatives

| Option                          | Why not                                                                                                                          |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| A shared Zustand or Redux store | Simple, but tight coupling and lockstep versions. Measured in [ADR 0003](./0003-state-sharing-between-remotes.md): no gain here. |
| Props only                      | Works for parent and child, not for sibling remotes such as catalog and header.                                                  |
| BroadcastChannel                | Built for tabs. The apps share one page. (Cart tabs sync through the `storage` event instead.)                                   |
| A pub-sub library               | An event bus on `window` is the same idea with one dependency less.                                                              |
| TypeScript types only           | No protection at runtime when two builds disagree.                                                                               |
| Valibot or io-ts instead of Zod | Smaller or heavier, and less familiar. Zod is a small cost per remote.                                                           |

## Consequences

- **Gain:** contract drift becomes a reported, handled error. The e2e test `contracts.spec.ts` sends invalid and version-mismatched payloads: the cart stays unchanged and nothing crashes.
- **Gain:** the apps can be tested alone. The header tests pass without knowing the cart exists.
- **Cost:** events are asynchronous and not checked by the compiler at the call site beyond the payload type. The schema is the single description of the contract.
- **Cost:** a small runtime validator in every remote, plus the boilerplate of schemas and snapshot requests.
- A command (`cart:add`) and a notification (`cart:updated`) look alike on the wire. The names say which is which.

## Revisit when

Event traffic grows complex enough to need a state machine or a shared store (ADR 0003 lists when), or the validator's size matters for a remote's budget.
