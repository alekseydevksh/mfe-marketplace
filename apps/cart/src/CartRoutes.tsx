import { Route, Routes } from 'react-router';

import { CheckoutPage } from './checkout/CheckoutPage';
import { ConfirmationPage } from './checkout/ConfirmationPage';
import { CartPage } from './page/CartPage';

/** The cart's sub-routes, relative to the path it is mounted on (`/cart/*`). */
export function CartRoutes() {
  return (
    <Routes>
      <Route index element={<CartPage />} />
      <Route path="checkout" element={<CheckoutPage />} />
      <Route path="confirmation/:orderId" element={<ConfirmationPage />} />
      <Route path="*" element={<p>Page not found.</p>} />
    </Routes>
  );
}
