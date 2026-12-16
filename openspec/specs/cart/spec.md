# Cart Specification

## Purpose

The cart remote owns the cart state, pricing rules, the cart pages and the mock checkout. It exposes a headless service so cart state exists on every page, not only when the cart route is mounted.

## Requirements

### Requirement: Exposed modules
The cart remote SHALL expose `./Routes`, `./CartService` (`{ init(): () => void }`) and `./mocks` (`{ handlers }`). It SHALL also run standalone.

#### Scenario: Service lifecycle
- **WHEN** the shell calls `init()` and later the returned dispose function
- **THEN** all event subscriptions are registered on init and removed on dispose

### Requirement: Event bridge
`CartService` SHALL listen to `cart:add`, `cart:remove` and `cart:snapshot-request`, validate each with Zod, and emit `cart:updated` after every change and in reply to a snapshot request. Invalid events SHALL be ignored and reported through the contracts `onInvalid` hook.

#### Scenario: Add
- **WHEN** a valid `cart:add` event is received
- **THEN** the store updates and a `cart:updated` event with the new totals is dispatched

#### Scenario: Invalid event
- **WHEN** a `cart:add` event with a negative price is dispatched
- **THEN** the cart does not change and the violation is reported

#### Scenario: Snapshot
- **WHEN** `cart:snapshot-request` is dispatched
- **THEN** `cart:updated` with the current state is dispatched

### Requirement: Cart state rules
The cart store SHALL be a Zustand store. Adding an existing product SHALL increment its line. Quantity per line SHALL be clamped to 1 through 10. Removing the last quantity removes the line.

#### Scenario: Clamp
- **WHEN** a line has quantity 9 and 5 more are added
- **THEN** the quantity is 10

### Requirement: Persistence and cross-tab sync
The cart SHALL persist to `localStorage` under `mp:cart:v1` and rehydrate when the `storage` event fires from another tab.

#### Scenario: Two tabs
- **WHEN** an item is added in tab A
- **THEN** tab B's cart and badge update without a reload

### Requirement: Pricing
All money SHALL be integer cents. Subtotal is the sum of line totals. Shipping is 0 when subtotal is at least 10000, otherwise 750. There is no tax. Total is subtotal plus shipping. The summary SHALL show how much more is needed for free shipping when applicable.

#### Scenario: Free shipping threshold
- **WHEN** the subtotal is exactly 10000
- **THEN** shipping is 0

#### Scenario: Just below the threshold
- **WHEN** the subtotal is 9999
- **THEN** shipping is 750 and the summary shows that 1 more cent (formatted as currency) gives free shipping

### Requirement: Cart page
`/cart` SHALL show line items (image, title, unit price, quantity stepper, line total, remove), the summary, "Clear cart" and "Checkout". An empty cart SHALL show an empty state with a link to `/catalog`. The UI reads the store directly.

#### Scenario: Remove
- **WHEN** the user removes a line
- **THEN** totals update and a `cart:updated` event is dispatched

### Requirement: Checkout
`/cart/checkout` SHALL show a form with name, email and address validated by Zod with accessible field-level errors, submit disabled while pending. It SHALL redirect to `/cart` when the cart is empty. Submitting SHALL call `POST /api/orders`.

#### Scenario: Validation
- **WHEN** the user submits with an invalid email
- **THEN** an error is announced for the email field and no request is sent

#### Scenario: Signed-in user
- **WHEN** a user is signed in (`session:changed` with a user) and the form name is empty
- **THEN** the name field is pre-filled with the user's name, and a name the shopper already typed is never replaced

#### Scenario: API failure
- **WHEN** the order request fails with 500
- **THEN** an error message with Retry is shown and the cart is kept

### Requirement: Confirmation
On a successful order the cart SHALL be cleared, the user SHALL be navigated to `/cart/confirmation/:orderId`, and a success toast SHALL be emitted. The confirmation page SHALL show the order id and total, and SHALL degrade gracefully on reload.

#### Scenario: Success
- **WHEN** the order succeeds
- **THEN** the confirmation page shows the order id and the header badge is hidden
