import { router } from 'expo-router';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Alert } from 'react-native';
import { api } from '../lib/api';
import type { WishlistEntry } from '../lib/types';
import { useAuth } from './auth';

interface WishlistState {
  entries: WishlistEntry[];
  has: (productId: string) => boolean;
  toggle: (category: string, productId: string) => void;
}

const WishlistContext = createContext<WishlistState | null>(null);

/** The customer's saved products, kept on the server. */
export function WishlistProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id;
  const [entries, setEntries] = useState<WishlistEntry[]>([]);

  useEffect(() => {
    setEntries([]);
    if (!userId) return;
    let alive = true;
    api.wishlist().then((list) => alive && setEntries(list), () => {});
    return () => {
      alive = false;
    };
  }, [userId]);

  const value = useMemo<WishlistState>(() => {
    const has = (productId: string) => entries.some((e) => e.productId === productId);
    return {
      entries,
      has,
      toggle: (category, productId) => {
        if (!userId) return router.push('/login');
        const saved = entries.find((e) => e.productId === productId);
        // Shown at once; put back if the server refuses.
        const without = (list: WishlistEntry[]) => list.filter((e) => e.productId !== productId);
        const entry = saved ?? { category, productId, addedAt: new Date().toISOString() };
        setEntries((list) => (saved ? without(list) : [entry, ...without(list)]));
        (saved ? api.removeWish(saved.category, productId) : api.addWish(category, productId)).catch((e: unknown) => {
          setEntries((list) => (saved ? [entry, ...without(list)] : without(list)));
          Alert.alert('บันทึกไม่สำเร็จ', e instanceof Error ? e.message : 'กรุณาลองใหม่');
        });
      },
    };
  }, [entries, userId]);

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist(): WishlistState {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used inside <WishlistProvider>');
  return ctx;
}
