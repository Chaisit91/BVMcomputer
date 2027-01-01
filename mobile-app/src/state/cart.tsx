import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api } from '../lib/api';
import type { CartCheck, CartItem } from '../lib/types';
import { useAuth } from './auth';

// One cart per customer, as on the web, so the next person on this phone never sees it.
// A guest's cart moves into the account they sign in to.
const GUEST_KEY = 'bvm_cart';
const keyFor = (owner: string) => (owner === 'guest' ? GUEST_KEY : `${GUEST_KEY}.${owner}`);

/** Can't be bought: sold out or no longer sold. */
export const isUnavailable = (item: CartItem) => item.stock === 0;
/** 1 … what's in stock; no upper limit until the first check has answered. */
const clamp = (quantity: number, stock?: number) => Math.max(1, stock ? Math.min(quantity, stock) : quantity);

interface CartState {
  items: CartItem[];
  /** The ticked lines that can be bought: what checkout sells. */
  selected: CartItem[];
  count: number;
  subtotal: number;
  add: (item: Omit<CartItem, 'quantity'>) => void;
  setQuantity: (productId: string, quantity: number) => void;
  /** One product, or every product without an id. */
  setSelected: (selected: boolean, productId?: string) => void;
  remove: (...productIds: string[]) => void;
  /** Today's prices and stock. A failed check changes nothing. */
  refresh: () => Promise<void>;
  /** "ซื้อเลย": one product to order by itself, leaving the cart as it is. */
  buyNow: CartItem | null;
  setBuyNow: (item: CartItem | null) => void;
}

const CartContext = createContext<CartState | null>(null);

async function read(owner: string): Promise<CartItem[]> {
  try {
    const items: unknown = JSON.parse((await AsyncStorage.getItem(keyFor(owner))) ?? '[]');
    return Array.isArray(items) ? items.filter((i) => i?.productId && i.quantity > 0) : [];
  } catch {
    return [];
  }
}

/** The same corrections, in the same words, as the storefront's cart. */
function applyCheck(item: CartItem, check: CartCheck | undefined): CartItem {
  if (!check) return item;
  const stock = check.available ? check.stock : 0;
  const notices: string[] = [];
  if (stock === 0) notices.push('สินค้าหมดหรือเลิกจำหน่ายแล้ว');
  else if (item.quantity > stock) notices.push(`เหลือ ${stock} ชิ้น ปรับจำนวนให้แล้ว`);
  const repriced = check.available && check.price !== item.price;
  if (repriced) notices.push('ราคาสินค้ามีการเปลี่ยนแปลง');
  const kept = stock > 0 && item.notice?.startsWith('สินค้าหมด') ? undefined : item.notice;
  return { ...item, stock, price: repriced ? check.price : item.price, quantity: clamp(item.quantity, stock), notice: notices.join(' · ') || kept };
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  const owner = ready ? (user?.id ?? 'guest') : null;
  const [cart, setCart] = useState<{ owner: string | null; items: CartItem[] }>({ owner: null, items: [] });
  const [buyNow, setBuyNow] = useState<CartItem | null>(null);
  const items = useMemo(() => (cart.owner === owner ? cart.items : []), [cart, owner]);
  const latest = useRef(items);
  latest.current = items;

  useEffect(() => {
    if (!owner) return;
    let alive = true;
    setBuyNow(null);
    void (async () => {
      let found = await read(owner);
      if (owner !== 'guest') {
        const guest = await read('guest');
        found = [...found, ...guest.filter((g) => !found.some((i) => i.productId === g.productId))];
        if (!alive) return;
        // Saved under the customer before the guest's copy goes, so nothing is lost in between.
        await AsyncStorage.setItem(keyFor(owner), JSON.stringify(found)).catch(() => {});
        await AsyncStorage.removeItem(GUEST_KEY).catch(() => {});
      }
      if (alive) setCart({ owner, items: found });
    })();
    return () => {
      alive = false;
    };
  }, [owner]);

  useEffect(() => {
    if (cart.owner) AsyncStorage.setItem(keyFor(cart.owner), JSON.stringify(cart.items)).catch(() => {});
  }, [cart]);

  const update = useCallback((change: (items: CartItem[]) => CartItem[]) => setCart((prev) => ({ ...prev, items: change(prev.items) })), []);

  const refresh = useCallback(async () => {
    const ids = latest.current.map((i) => i.productId);
    if (!ids.length) return;
    try {
      const checks = new Map((await api.cartCheck(ids)).map((c) => [c.id, c]));
      update((list) => list.map((i) => applyCheck(i, checks.get(i.productId))));
    } catch {
      // The backend checks again when the order is placed.
    }
  }, [update]);

  // A new product in the cart: find out how many the shop has.
  const ids = items.map((i) => i.productId).join();
  useEffect(() => {
    if (ids) void refresh();
  }, [ids, refresh]);

  const value = useMemo<CartState>(() => {
    const selected = items.filter((i) => !i.unselected && !isUnavailable(i));
    return {
      items,
      selected,
      count: items.reduce((n, i) => n + i.quantity, 0),
      subtotal: selected.reduce((n, i) => n + i.price * i.quantity, 0),
      add: (item) =>
        update((list) => {
          const found = list.find((i) => i.productId === item.productId);
          if (!found) return [...list, { ...item, quantity: 1 }];
          return list.map((i) => (i === found ? { ...i, ...item, quantity: clamp(i.quantity + 1, i.stock), unselected: false } : i));
        }),
      setQuantity: (productId, quantity) => update((list) => list.map((i) => (i.productId === productId ? { ...i, quantity: clamp(quantity, i.stock) } : i))),
      setSelected: (on, productId) => update((list) => list.map((i) => (!productId || i.productId === productId ? { ...i, unselected: !on } : i))),
      remove: (...gone) => update((list) => list.filter((i) => !gone.includes(i.productId))),
      refresh,
      buyNow,
      setBuyNow,
    };
  }, [items, buyNow, refresh, update]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartState {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>');
  return ctx;
}
