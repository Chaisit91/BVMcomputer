import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { checkCartProducts, type CartProductCheck } from '../../api/cartApi';
import type { Product } from '../../types';
import { originFromPath, type OrderOrigin } from '../../lib/orderOrigin';

export interface CartItem {
  product: Product;
  quantity: number;
  /** Storefront page it was added from — sent with the order so staff can see where purchases come from. */
  origin?: OrderOrigin;
  /** Unticked on the cart page: stays in the cart but isn't part of the order. Absent = ticked. */
  unselected?: boolean;
  /** Units the shop has, from the last check with the backend. Absent = not checked yet. */
  stock?: number;
  /** What the last check changed, so the customer is told instead of being surprised at the total. */
  notice?: string;
}

interface CartState {
  items: CartItem[];
}

const initialState: CartState = {
  items: [],
};

/** 1 … what's in stock. An unchecked item has no upper limit yet; the check after adding brings it down. */
const clampQuantity = (quantity: number, stock: number | undefined) =>
  Math.max(1, stock ? Math.min(quantity, stock) : quantity);

/** Can this line be bought at all? */
export const isUnavailable = (item: CartItem) => item.stock === 0;

/** Ask the backend for today's price and stock of everything in the cart. */
export const refreshCart = createAsyncThunk<CartProductCheck[] | null, void, { state: { cart: CartState } }>(
  'cart/refresh',
  (_, { getState }) => checkCartProducts(getState().cart.items.map((item) => item.product.id)),
  { condition: (_, { getState }) => getState().cart.items.length > 0 },
);

const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    // Call sites just dispatch the product; the page it was added from is read here, once, for all of them.
    addToCart: {
      reducer: (state, action: PayloadAction<Product, string, { origin: OrderOrigin }>) => {
        const existing = state.items.find((item) => item.product.id === action.payload.id);
        if (existing) {
          existing.quantity = clampQuantity(existing.quantity + 1, existing.stock);
          existing.unselected = false;
        } else {
          state.items.push({ product: action.payload, quantity: 1, origin: action.meta.origin });
        }
      },
      prepare: (product: Product) => ({ payload: product, meta: { origin: originFromPath(window.location.pathname) } }),
    },
    removeFromCart: (state, action: PayloadAction<string>) => {
      state.items = state.items.filter((item) => item.product.id !== action.payload);
    },
    /** After an order: only what was ordered leaves the cart. */
    removeOrdered: (state, action: PayloadAction<string[]>) => {
      state.items = state.items.filter((item) => !action.payload.includes(item.product.id));
    },
    setQuantity: (state, action: PayloadAction<{ productId: string; quantity: number }>) => {
      const item = state.items.find((i) => i.product.id === action.payload.productId);
      if (item) item.quantity = clampQuantity(action.payload.quantity, item.stock);
    },
    /** Tick / untick one product, or every product when no id is given. */
    setSelected: (state, action: PayloadAction<{ productId?: string; selected: boolean }>) => {
      const { productId, selected } = action.payload;
      for (const item of state.items) {
        if (productId === undefined || item.product.id === productId) item.unselected = !selected;
      }
    },
    clearCart: (state) => {
      state.items = [];
    },
    /** Swap in the cart that belongs to whoever is signed in now (see cartStorage). */
    cartLoaded: (state, action: PayloadAction<CartItem[]>) => {
      state.items = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(refreshCart.fulfilled, (state, action) => {
      if (!action.payload) return;
      const checks = new Map(action.payload.map((check) => [check.id, check]));
      for (const item of state.items) {
        // Added while the check was in flight — the next check covers it.
        const check = checks.get(item.product.id);
        if (!check) continue;
        const stock = check.available ? check.stock : 0;
        const notices: string[] = [];
        if (stock === 0) notices.push('สินค้าหมดหรือเลิกจำหน่ายแล้ว');
        else if (item.quantity > stock) notices.push(`เหลือ ${stock} ชิ้น ปรับจำนวนให้แล้ว`);
        if (check.available && check.price !== item.product.price) {
          notices.push('ราคาสินค้ามีการเปลี่ยนแปลง');
          item.product.price = check.price;
        }
        item.stock = stock;
        item.quantity = clampQuantity(item.quantity, stock);
        if (notices.length > 0) item.notice = notices.join(' · ');
        else if (stock > 0 && item.notice?.startsWith('สินค้าหมด')) item.notice = undefined;
      }
    });
  },
});

export const { addToCart, removeFromCart, removeOrdered, setQuantity, setSelected, clearCart, cartLoaded } = cartSlice.actions;
export default cartSlice.reducer;
