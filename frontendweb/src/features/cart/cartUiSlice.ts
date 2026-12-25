import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { addToCart } from './cartSlice';

interface CartUiState {
  isOpen: boolean;
  /** "Added to cart" notice from a category page (see CartAddedToast). A new id restarts it. */
  addedNotice: { id: number; categoryTitle: string } | null;
  /**
   * Counts successful "add to cart" actions — the navbar cart button's animation trigger (see CartButton).
   * Only a real add moves it: purchaseGuard stops a signed-out add before it reaches the reducers, and loading the
   * cart from storage or the backend never dispatches addToCart, so a page load never animates.
   */
  addPulse: number;
}

const initialState: CartUiState = {
  isOpen: false,
  addedNotice: null,
  addPulse: 0,
};

const cartUiSlice = createSlice({
  name: 'cartUi',
  initialState,
  reducers: {
    openCart: (state) => {
      state.isOpen = true;
    },
    closeCart: (state) => {
      state.isOpen = false;
    },
    toggleCart: (state) => {
      state.isOpen = !state.isOpen;
    },
    showAddedNotice: (state, action: PayloadAction<string>) => {
      state.addedNotice = { id: (state.addedNotice?.id ?? 0) + 1, categoryTitle: action.payload };
    },
    dismissAddedNotice: (state) => {
      state.addedNotice = null;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(addToCart, (state) => {
      state.addPulse += 1;
    });
  },
});

export const { openCart, closeCart, toggleCart, showAddedNotice, dismissAddedNotice } = cartUiSlice.actions;
export default cartUiSlice.reducer;
