# Shell Specification

## Purpose

The shell is the host application. It owns the page layout, the router, toasts, error reporting, the mock API worker and the loading of remotes at runtime. It contains no product features of its own except the About page and the footer.

Architecture details: `design.md` sections 3 and 6.

## Requirements

### Requirement: Layout and landmarks
The shell SHALL render a persistent layout with a header slot (the `header` remote), a `main` area for routes, a footer owned by the shell, and a toast host. It SHALL provide a skip-to-content link and semantic landmarks (`header`, `main`, `footer`).

#### Scenario: Skip link
- **WHEN** a keyboard user presses Tab on a fresh page load
- **THEN** the first focusable element is a "Skip to content" link that moves focus to `main`

### Requirement: Routing
The shell SHALL own the single browser router and the following routes: `/` redirects to `/catalog`; `/catalog/*` renders the `catalog` remote; `/cart/*` renders the `cart` remote; `/about` is rendered by the shell; any other path renders a shell-owned Not Found page. History fallback SHALL work for deep links.

#### Scenario: Root redirect
- **WHEN** a user opens `/`
- **THEN** the URL becomes `/catalog` and the product list is shown

#### Scenario: Unknown path
- **WHEN** a user opens `/does-not-exist`
- **THEN** the Not Found page is shown inside the normal layout

### Requirement: Runtime remote registry
The shell SHALL load the list of remotes from `/remotes.json` at startup and register them with the Module Federation runtime. It SHALL NOT hardcode remote URLs at build time. `remotes.json` SHALL be served with `Cache-Control: no-cache`.

#### Scenario: Changing a remote URL
- **WHEN** `remotes.json` is edited to point `catalog` to another manifest URL and the page is reloaded
- **THEN** the shell loads the catalog from the new URL without being rebuilt

### Requirement: Remote isolation and fallbacks
The shell SHALL render every remote inside a `RemoteBoundary` that shows a loading state, distinguishes load errors from render errors, shows a per-remote fallback with a Retry action, and retries load errors with limited exponential backoff. A failing remote SHALL NOT prevent the rest of the shell from rendering.

#### Scenario: Catalog is down
- **WHEN** the catalog manifest cannot be fetched
- **THEN** the header, footer and cart keep working and the catalog area shows a friendly error with a Retry button

#### Scenario: Header is down
- **WHEN** the header remote cannot be loaded
- **THEN** a minimal static bar with the logo link is shown instead

#### Scenario: Recovery
- **WHEN** the failed remote becomes available again and the user presses Retry
- **THEN** the remote renders normally without a full page reload

#### Scenario: Invalid module shape
- **WHEN** a remote loads but its exposed module does not match the expected shape from `@mp/contracts`
- **THEN** the boundary treats it as a load error and shows the fallback

### Requirement: Toast host
The shell SHALL listen to the `ui:toast` event and render toasts with `aria-live="polite"`. Toasts SHALL auto-dismiss after 4 seconds, pause on hover, be dismissible by click, and stack at most 3 at a time.

#### Scenario: Toast from a remote
- **WHEN** any app emits a valid `ui:toast` event
- **THEN** a toast with that message and kind appears and disappears after 4 seconds

### Requirement: Cart service bootstrap
The shell SHALL load and initialize `cart/CartService` before rendering routes. If the cart remote is unavailable, the shell SHALL continue without it and show a non-blocking toast.

#### Scenario: Cart state on every page
- **WHEN** a product was added earlier and the user opens `/catalog`
- **THEN** the header badge already shows the persisted quantity

### Requirement: Session stub (optional, Step 22)
If the optional session step is implemented, the shell SHALL own a demo session. It SHALL keep the user in memory and in `sessionStorage` (`mp:session:v1`), emit `session:changed` at startup, set the demo user on `session:login-request`, clear it on `session:logout-request`, and emit the current state on `session:snapshot-request`. No other app SHALL store or decide the session.

#### Scenario: Login request
- **WHEN** `session:login-request` is dispatched
- **THEN** the shell stores the demo user and dispatches `session:changed` with that user

#### Scenario: Logout request
- **WHEN** `session:logout-request` is dispatched
- **THEN** the shell clears the stored user and dispatches `session:changed` with no user

#### Scenario: Session after reload
- **WHEN** the page is reloaded in the same tab while signed in
- **THEN** the shell dispatches `session:changed` with the stored user at startup

#### Scenario: Late listener
- **WHEN** `session:snapshot-request` is dispatched
- **THEN** the shell dispatches `session:changed` with the current state

### Requirement: Mock API bootstrap
When `PUBLIC_ENABLE_MOCKS` is true, the shell SHALL start the MSW worker before rendering, load `./mocks` from each remote that exposes it and register all handlers. A remote that is unavailable SHALL be skipped with a console warning.

#### Scenario: Product request
- **WHEN** the catalog requests `/api/products` with mocks enabled
- **THEN** the shell's worker answers it with seed data

### Requirement: Error reporting
The shell SHALL initialize Sentry exactly once, driven by environment variables, and be a no-op when no DSN is set. Errors caught by `RemoteBoundary` SHALL be reported with tags `remote`, `remote_version` and `module`. Contract violations SHALL become breadcrumbs. Request bodies and breadcrumbs SHALL be scrubbed of email and address fields.

#### Scenario: Remote render crash
- **WHEN** a remote throws during render and a DSN is configured
- **THEN** an event tagged with that remote's name is sent and the fallback is shown

### Requirement: Build info page
The shell SHALL render `/about` with a table built from `remotes.json` and each remote's `meta.json` (name, version, git sha, build time, `@mp/ui` version, `@mp/contracts` version). A failed fetch SHALL show "unavailable" for that row only.

#### Scenario: Independent deploy is visible
- **WHEN** only the catalog is redeployed and `/about` is reloaded
- **THEN** only the catalog row shows a new version and build time

### Requirement: Accessibility and focus
On route change the shell SHALL move focus to the main heading or `main`. All interactive elements SHALL be keyboard reachable with visible focus styles.

#### Scenario: Focus after navigation
- **WHEN** the user navigates from the catalog to the cart
- **THEN** focus moves to the cart page heading
