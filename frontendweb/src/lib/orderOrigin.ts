import type { CartItem } from '../features/cart/cartSlice';

/** Storefront pages an order can come from — the backend stores the same keys (see ORDER_ORIGINS). */
export type OrderOrigin = 'build' | 'upgrade' | 'category' | 'product' | 'search' | 'home' | 'other';

export function originFromPath(pathname: string): OrderOrigin {
  if (pathname === '/build' || pathname.startsWith('/build/')) return 'build';
  if (pathname.startsWith('/upgrade-pc') || pathname.startsWith('/guides/upgrade')) return 'upgrade';
  if (pathname.startsWith('/category/') || ['/deals', '/popular', '/new-arrivals'].includes(pathname)) return 'category';
  if (pathname.startsWith('/product/')) return 'product';
  if (pathname.startsWith('/search')) return 'search';
  if (pathname === '/') return 'home';
  return 'other';
}

/**
 * One order, one origin. A cart can mix pages, so the build and upgrade pages win (that is the question staff
 * ask: "did they come through the PC builder?"), otherwise the first item's page.
 */
export function pickOrigin(items: Pick<CartItem, 'origin'>[]): OrderOrigin | undefined {
  const origins = items.map((item) => item.origin).filter((origin): origin is OrderOrigin => !!origin);
  return origins.find((o) => o === 'build') ?? origins.find((o) => o === 'upgrade') ?? origins[0];
}
