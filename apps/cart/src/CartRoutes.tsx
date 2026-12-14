import { Route, Routes } from 'react-router';

function CartPlaceholder() {
  // Replaced by the cart page in Step 13.
  return (
    <section>
      <h1>Cart</h1>
      <p>The cart page arrives in the next step.</p>
    </section>
  );
}

/** The cart's sub-routes, relative to the path it is mounted on (`/cart/*`). */
export function CartRoutes() {
  return (
    <Routes>
      <Route index element={<CartPlaceholder />} />
      <Route path="*" element={<p>Page not found.</p>} />
    </Routes>
  );
}
