# Header Specification

## Purpose

The header is a horizontal-split remote: navigation, search and the cart badge, rendered in every page of the shell. It knows nothing about the cart implementation. It only listens to events and writes the search term to the URL.

## Requirements

### Requirement: Exposed module
The header remote SHALL expose `./Header` as a default-exported React component, matching the type in `@mp/contracts`.

#### Scenario: Loaded by the shell
- **WHEN** the shell loads `header/Header` through `RemoteBoundary`
- **THEN** the header renders inside the shell layout

### Requirement: Navigation
The header SHALL show the logo (link to `/catalog`) and navigation links to Catalog and Cart. The active link SHALL be highlighted, including for nested routes.

#### Scenario: Nested route
- **WHEN** the user is on `/catalog/some-product`
- **THEN** the Catalog link is marked as the current section

### Requirement: Search writes to the URL
The header SHALL provide a search input. Submitting SHALL navigate to `/catalog?q=<term>` with other params removed. Clearing and submitting SHALL remove `q`. On the catalog route the input SHALL be pre-filled from the current `q`.

#### Scenario: Search
- **WHEN** the user types "lamp" and presses Enter
- **THEN** the URL is `/catalog?q=lamp`

#### Scenario: Prefill
- **WHEN** the user opens `/catalog?q=lamp` directly
- **THEN** the search input contains "lamp"

### Requirement: Cart badge
The header SHALL show the total cart quantity from `cart:updated` events, hidden when 0, `99+` above 99, with the accessible label "Cart, N items". On mount it SHALL emit `cart:snapshot-request` to obtain the current value.

#### Scenario: Add to cart
- **WHEN** a valid `cart:updated` event with `totalQuantity` 3 is received
- **THEN** the badge shows 3

#### Scenario: Reload
- **WHEN** the page is reloaded with items in the persisted cart
- **THEN** the badge shows the persisted quantity after the snapshot reply

### Requirement: Standalone mode
The header SHALL run alone (`pnpm --filter @mp/header dev`) in a bare page with a memory router, without the shell.

#### Scenario: Standalone development
- **WHEN** only the header dev server runs
- **THEN** a page renders the header and search navigation works against the memory router

### Requirement: Session control (optional, Step 22)
If the optional session step is implemented, the header SHALL show "Sign in" or the user name with "Sign out", driven only by events. Pressing Sign in SHALL emit `session:login-request` and pressing Sign out SHALL emit `session:logout-request`. The header SHALL emit `session:snapshot-request` on mount and show the state from `session:changed`, never its own guess.

#### Scenario: Sign in
- **WHEN** the user presses Sign in
- **THEN** the header emits `session:login-request` and shows the name after `session:changed`

#### Scenario: Sign out
- **WHEN** the user presses Sign out
- **THEN** the header emits `session:logout-request` and shows Sign in after `session:changed` with no user

#### Scenario: Session after reload
- **WHEN** the page is reloaded while signed in
- **THEN** the header emits `session:snapshot-request` and shows the name from the reply
