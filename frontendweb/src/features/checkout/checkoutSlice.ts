import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { logoutUser, sessionExpired, signedIn } from '../auth/authSlice';
import { originFromPath } from '../../lib/orderOrigin';
import type { CartItem } from '../cart/cartSlice';
import type { PaymentBankId, PaymentMethodId, ShippingMethodId } from '../../types/api';

/**
 * What the customer had picked on the checkout page, kept while they hop over to the account
 * pages to add a shipping / tax-invoice address. The checkout page unmounts during that trip, so
 * without this the shipping method, payment method, coupon and "ขอใบกำกับภาษี" would reset.
 * It is a one-shot snapshot: the checkout page reads it once when it mounts, then clears it.
 */
export interface CheckoutDraft {
  /** null = the customer hasn't picked one yet — checkout never chooses a shipping / payment method for them. */
  shippingMethod: ShippingMethodId | null;
  paymentMethod: PaymentMethodId | null;
  couponCode: string;
  /** `subtotal` = the amount the discount was worked out for; a different one means it must be checked again. */
  coupon: { code: string; discount: number; subtotal: number } | null;
  taxRequested: boolean;
  /** Saved account address chosen for this order (not the account's default — that is never changed here). */
  selectedAddressId: string | null;
  selectedTaxAddressId: string | null;
  /** Saved account card chosen for "บัตรเครดิต / เดบิต". */
  selectedCardId: string | null;
  /** Bank chosen under "โอนผ่านธนาคาร". */
  selectedBankId?: PaymentBankId | null;
  /** Checkout stage to come back to ('review' = step 1, 'payment' = step 2). */
  stage?: 'review' | 'payment';
}

const emptyDraft: CheckoutDraft = {
  shippingMethod: null,
  paymentMethod: null,
  couponCode: '',
  coupon: null,
  taxRequested: false,
  selectedAddressId: null,
  selectedTaxAddressId: null,
  selectedCardId: null,
};

interface CheckoutState {
  draft: CheckoutDraft | null;
  /**
   * "ซื้อเลย" from a product page: the item(s) checkout should sell instead of the cart. Kept apart
   * from the cart on purpose — buying now never adds to, changes or empties the cart. null = checkout
   * uses the cart as usual.
   */
  buyNow: CartItem[] | null;
}

const initialState: CheckoutState = { draft: null, buyNow: null };

const checkoutSlice = createSlice({
  name: 'checkout',
  initialState,
  reducers: {
    saveCheckoutDraft: (state, action: PayloadAction<CheckoutDraft>) => {
      state.draft = action.payload;
    },
    clearCheckoutDraft: (state) => {
      state.draft = null;
    },
    /**
     * Called by the account page right after an address added from checkout was saved, so the
     * checkout page comes back with that address selected. Works even if the draft was lost
     * (e.g. the account page was reloaded) — the other picks then just start from their defaults.
     */
    selectAddressForCheckout: (state, action: PayloadAction<{ kind: 'address' | 'tax'; id: string }>) => {
      const draft = state.draft ?? { ...emptyDraft };
      if (action.payload.kind === 'address') {
        draft.selectedAddressId = action.payload.id;
      } else {
        draft.selectedTaxAddressId = action.payload.id;
        draft.taxRequested = true;
      }
      state.draft = draft;
    },
    /** "ซื้อเลย": checkout this one product (at the chosen quantity) on its own, leaving the cart untouched. */
    startBuyNow: {
      reducer: (state, action: PayloadAction<CartItem>) => {
        state.buyNow = [action.payload];
      },
      // "ซื้อเลย" carries the page it was pressed on, unless the caller already set one.
      prepare: (item: CartItem) => ({ payload: { ...item, origin: item.origin ?? originFromPath(window.location.pathname) } }),
    },
    /** Back to checking out the cart — entering checkout from the cart, or after a buy-now order is placed. */
    clearBuyNow: (state) => {
      state.buyNow = null;
    },
  },
  extraReducers: (builder) => {
    // Picks refer to one customer's saved addresses — drop them when who's signed in changes. A pending
    // buy-now item isn't tied to an account, so it survives (e.g. a guest who signs in during checkout).
    const resetKeepingBuyNow = (state: CheckoutState): CheckoutState => ({ ...initialState, buyNow: state.buyNow });
    builder
      .addCase(logoutUser.fulfilled, resetKeepingBuyNow)
      .addCase(sessionExpired, resetKeepingBuyNow)
      .addMatcher(signedIn, resetKeepingBuyNow);
  },
});

export const { saveCheckoutDraft, clearCheckoutDraft, selectAddressForCheckout, startBuyNow, clearBuyNow } = checkoutSlice.actions;
export default checkoutSlice.reducer;
