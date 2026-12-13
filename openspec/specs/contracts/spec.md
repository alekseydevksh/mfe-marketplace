# Contracts Specification

## Purpose

`@mp/contracts` is the only thing apps share besides the design system. It defines the typed, validated agreements between micro-frontends: events, URL params and the shape of exposed modules. It is the mechanism that keeps boundaries enforceable.

The event table, transport and payloads are in `design.md` section 3.7. This spec defines the required behavior.

## Requirements

### Requirement: Event envelope and validation
Every event SHALL be dispatched as `CustomEvent('mp:<name>')` on `window` with `detail = { v: <int>, ...payload }`. `emit` SHALL validate the payload with its Zod schema before dispatching. `on` SHALL validate on receipt, drop invalid events and call `onInvalid`, and return an unsubscribe function.

#### Scenario: Invalid emit in development
- **WHEN** `emit('cart:add', { quantity: 0 })` is called in development
- **THEN** it throws a descriptive error and nothing is dispatched

#### Scenario: Invalid emit in production
- **WHEN** the same call happens in production mode
- **THEN** nothing is dispatched and `onInvalid` is called

#### Scenario: Invalid receive
- **WHEN** a malformed event is dispatched directly on `window`
- **THEN** handlers registered with `on` are not called and `onInvalid` is called

### Requirement: Independence from observability and React
The core package SHALL NOT depend on Sentry. React helpers SHALL live in the optional subpath `@mp/contracts/react`. The shell SHALL configure `onInvalid` through `configureContracts`.

#### Scenario: Unconfigured
- **WHEN** `onInvalid` is not configured
- **THEN** violations are logged with `console.warn` and nothing throws in production

### Requirement: Versioning
A breaking payload change SHALL bump the event's `v`. Receivers SHALL accept both the old and the new version for one release. Any schema change SHALL come with a changeset.

#### Scenario: Version mismatch
- **WHEN** an event arrives with an unknown `v`
- **THEN** it is treated as invalid and reported

### Requirement: URL contract
The catalog's search params (`q`, `category`, `sort`, `page`) SHALL be a documented public contract. Renaming one is a breaking change.

#### Scenario: Link from another remote
- **WHEN** any remote links to `/catalog?category=Books`
- **THEN** the catalog shows the Books category

### Requirement: Remote module types
The package SHALL export the TypeScript types of every exposed module (`remotes.ts`) used by both the shell and the remotes, and the shared `Product` and `CartItem` schemas.

#### Scenario: Type check
- **WHEN** a remote changes the shape of an exposed module
- **THEN** typecheck fails in the shell until the contract is updated
