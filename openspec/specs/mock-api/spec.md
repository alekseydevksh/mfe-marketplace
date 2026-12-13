# Mock API Specification

## Purpose

There is no real backend. MSW answers API requests in the browser, in local development and in the deployed demo, so the product behaves like a real app and remotes can be developed independently.

## Requirements

### Requirement: Seed data
The mocks SHALL provide 24 products in 4 categories (Electronics, Home, Books, Outdoor). Each product SHALL have `id` (slug), `title`, `description`, `priceCents`, `category`, `rating` (1.0 to 5.0), `stock` (0 allowed) and an `imageUrl` that is a generated placeholder data URI, so no external requests are made. The data SHALL be deterministic.

#### Scenario: Stable data
- **WHEN** the app starts twice
- **THEN** the same products with the same ids and prices are returned

### Requirement: Product endpoints
`GET /api/products` SHALL support `q` (case-insensitive over title and description), `category`, `sort`, `page` and `pageSize`, and return `{ items, total, page, pageSize }`. `GET /api/products/:id` SHALL return the product or 404. `GET /api/categories` SHALL return `[{ name, count }]`.

#### Scenario: Search
- **WHEN** `q=lamp` is requested
- **THEN** only products whose title or description contain "lamp" are returned and `total` matches

### Requirement: Order endpoint
`POST /api/orders` SHALL validate the body with Zod and return `201 { orderId, totalCents }` or `422` with field errors.

#### Scenario: Invalid body
- **WHEN** the email is missing
- **THEN** the response is 422 with an `email` error

### Requirement: Realistic behavior
Responses SHALL have random latency between 300 and 600 ms. `localStorage['mp:mock']` SHALL switch behavior: `slow` (about 2.5 s) or `error` (500 on every call).

#### Scenario: Error mode
- **WHEN** `mp:mock` is `error`
- **THEN** every API call returns 500

### Requirement: Ownership and placement
The catalog SHALL own the product and category handlers, the cart SHALL own the orders handler, and each SHALL expose them as `./mocks`. The shell registers all handlers in one worker. `msw` SHALL be a shared singleton so handlers created in a remote work with the shell's worker.

#### Scenario: One worker
- **WHEN** the shell runs with all remotes
- **THEN** only the shell's service worker is registered and it answers requests from every remote
