import type { Middleware } from '@reduxjs/toolkit';
import { requestLogin } from '../features/auth/authSlice';
import { addToCart } from '../features/cart/cartSlice';
import { startBuyNow } from '../features/checkout/checkoutSlice';

/**
 * Buying needs an account. Whatever button, card or page dispatches "add to cart" or "buy now", a signed-out
 * visitor gets the login dialog instead and nothing is added — one place covers every call site (and any new
 * one). Pages that show feedback after adding (a toast, a redirect) also check first with `useRequireLogin`,
 * so they never confirm something this guard dropped. The backend still has the final say: placing an order
 * without a valid session is refused there (401).
 */
export const purchaseGuard: Middleware<object, { auth: { isAuthenticated: boolean } }> = (api) => (next) => (action) => {
  if ((addToCart.match(action) || startBuyNow.match(action)) && !api.getState().auth.isAuthenticated) {
    return api.dispatch(requestLogin());
  }
  return next(action);
};
