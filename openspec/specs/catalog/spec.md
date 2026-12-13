# Catalog Specification

## Purpose

The catalog is a vertical-split remote that owns product browsing: list, filters, search results, product detail and "add to cart". It never reads cart state. It talks to the cart only by emitting events.

## Requirements

### Requirement: Exposed modules
The catalog remote SHALL expose `./Routes` (default-exported component that renders its own sub-routes) and `./mocks` (`{ handlers }`). It SHALL also run standalone with its own MSW worker and memory router.

#### Scenario: Standalone
- **WHEN** only the catalog dev server runs
- **THEN** the product list works against its own mocks

### Requirement: Product list
The catalog SHALL show products in a grid with image, title, price (integer cents formatted by `Price`), rating, category badge and an "Add to cart" button. Page size is 12.

#### Scenario: First page
- **WHEN** the user opens `/catalog` with the seed data
- **THEN** 12 products are shown and pagination indicates more pages

### Requirement: URL-driven state
Filters and pagination SHALL live in URL search params: `q`, `category`, `sort` (`relevance` default, `price-asc`, `price-desc`, `rating`, `title`) and `page` (1-based). Changing a filter SHALL reset `page` to 1. Back and forward SHALL restore previous states.

#### Scenario: Shareable link
- **WHEN** a user opens `/catalog?category=Books&sort=price-asc&page=2`
- **THEN** page 2 of Books sorted by ascending price is shown

#### Scenario: Filter resets page
- **WHEN** the user is on page 3 and selects a category
- **THEN** the URL has `page=1` or no `page`

### Requirement: Categories
The catalog SHALL show categories with product counts and allow selecting or clearing one.

#### Scenario: Counts
- **WHEN** categories load
- **THEN** each shows the number of products in it

### Requirement: Product detail
The catalog SHALL render `/catalog/:productId` with image, description, price, stock status, a quantity selector (1 to 10), "Add to cart" (disabled when stock is 0) and "Back to results" that keeps the previous search params. Unknown ids SHALL show a 404 state.

#### Scenario: Out of stock
- **WHEN** a product has stock 0
- **THEN** "Add to cart" is disabled and a stock message is shown

#### Scenario: Unknown product
- **WHEN** the user opens `/catalog/unknown-id`
- **THEN** a "product not found" state is shown with a link back to the list

### Requirement: Add to cart via events
"Add to cart" SHALL emit a valid `cart:add` event (quantity 1 from list cards, selected quantity from the detail page) followed by a `ui:toast` success event. The catalog SHALL NOT import or read anything from the cart.

#### Scenario: Add from the list
- **WHEN** the user presses "Add to cart" on a card
- **THEN** a `cart:add` event with that product's id, title, price, image and quantity 1 is dispatched and a toast appears

### Requirement: Async states
The catalog SHALL show loading skeletons, an empty-results message with a "Clear filters" action, and an error state with Retry. Pagination SHALL keep previous data visible while the next page loads.

#### Scenario: Empty results
- **WHEN** a search matches nothing
- **THEN** an empty state is shown and "Clear filters" resets the URL params

#### Scenario: API error
- **WHEN** `mp:mock` is `error` in localStorage
- **THEN** an error state with Retry is shown and Retry refetches

### Requirement: Data access
The catalog SHALL use TanStack Query with its own `QueryClient`. Query keys SHALL include all filter params. API responses SHALL be parsed with Zod.

#### Scenario: Invalid response
- **WHEN** the API returns a product that does not match the schema
- **THEN** the error state is shown and the error is reported, not rendered as broken UI
