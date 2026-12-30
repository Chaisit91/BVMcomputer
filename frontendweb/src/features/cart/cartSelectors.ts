import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '../../app/store';
import { isUnavailable } from './cartSlice';

export const selectCartItems = (state: RootState) => state.cart.items;

/** The ticked lines that can be bought — what checkout sells. */
export const selectCheckoutItems = createSelector([selectCartItems], (items) =>
  items.filter((item) => !item.unselected && !isUnavailable(item)),
);

export const selectCartCount = (state: RootState) =>
  state.cart.items.reduce((sum, item) => sum + item.quantity, 0);

export const selectCartTotal = (state: RootState) =>
  state.cart.items.reduce((sum, item) => sum + (isUnavailable(item) ? 0 : item.product.price * item.quantity), 0);

export const selectIsCartOpen = (state: RootState) => state.cartUi.isOpen;

export const selectCartRecommendationPool = (state: RootState) => state.cartRecommendation.items;
