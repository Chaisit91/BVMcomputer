import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Product } from '../../types';
import { originFromPath, type OrderOrigin } from '../../lib/orderOrigin';

export interface CartItem {
  product: Product;
  quantity: number;
  /** Storefront page it was added from — sent with the order so staff can see where purchases come from. */
  origin?: OrderOrigin;
}

interface CartState {
  items: CartItem[];
}

const initialState: CartState = {
  items: [],
};

const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    // Call sites just dispatch the product; the page it was added from is read here, once, for all of them.
    addToCart: {
      reducer: (state, action: PayloadAction<Product, string, { origin: OrderOrigin }>) => {
        const existing = state.items.find((item) => item.product.id === action.payload.id);
        if (existing) {
          existing.quantity += 1;
        } else {
          state.items.push({ product: action.payload, quantity: 1, origin: action.meta.origin });
        }
      },
      prepare: (product: Product) => ({ payload: product, meta: { origin: originFromPath(window.location.pathname) } }),
    },
    removeFromCart: (state, action: PayloadAction<string>) => {
      state.items = state.items.filter((item) => item.product.id !== action.payload);
    },
    setQuantity: (state, action: PayloadAction<{ productId: string; quantity: number }>) => {
      const item = state.items.find((i) => i.product.id === action.payload.productId);
      if (item) item.quantity = Math.max(1, action.payload.quantity);
    },
    clearCart: (state) => {
      state.items = [];
    },
  },
});

export const { addToCart, removeFromCart, setQuantity, clearCart } = cartSlice.actions;
export default cartSlice.reducer;
