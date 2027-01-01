import type { Store } from '@reduxjs/toolkit';
import { cartLoaded, refreshCart, type CartItem } from './cartSlice';

/*
 * The cart lives in this browser, one per customer: it survives a reload, disappears on logout, and is
 * back when the same customer signs in again — the next customer on a shared computer never sees it.
 */
const keyFor = (userId: string) => `bvm.cart.${userId}`;

function read(userId: string): CartItem[] {
  try {
    const items: unknown = JSON.parse(localStorage.getItem(keyFor(userId)) ?? '[]');
    return Array.isArray(items) ? items.filter((item) => item?.product?.id && item.quantity > 0) : [];
  } catch {
    return [];
  }
}

function write(userId: string, items: CartItem[]) {
  try {
    if (items.length > 0) localStorage.setItem(keyFor(userId), JSON.stringify(items));
    else localStorage.removeItem(keyFor(userId));
  } catch {
    // Storage blocked or full — the cart just won't survive a reload.
  }
}

interface PersistedState {
  auth: { user: { id: string } | null };
  cart: { items: CartItem[] };
}

const idsOf = (items: CartItem[]) => items.map((item) => item.product.id).join();

export function persistCart(store: Store<PersistedState> & { dispatch: (action: never) => unknown }) {
  const dispatch = store.dispatch as (action: unknown) => unknown;
  let userId: string | null = null;
  let items = store.getState().cart.items;

  const sync = () => {
    const state = store.getState();
    const nextUserId = state.auth.user?.id ?? null;
    if (nextUserId !== userId) {
      userId = nextUserId;
      items = userId ? read(userId) : [];
      dispatch(cartLoaded(items));
      if (items.length > 0) dispatch(refreshCart());
      return;
    }
    if (state.cart.items === items) return;
    const productsChanged = idsOf(state.cart.items) !== idsOf(items);
    items = state.cart.items;
    if (userId) write(userId, items);
    // A new product in the cart: find out how many the shop has, so the quantity can't go past it.
    if (productsChanged && items.length > 0) dispatch(refreshCart());
  };

  store.subscribe(sync);
  sync();

  // Another tab changed this customer's cart.
  window.addEventListener('storage', (event) => {
    if (!userId || event.key !== keyFor(userId)) return;
    items = read(userId);
    dispatch(cartLoaded(items));
  });
}
