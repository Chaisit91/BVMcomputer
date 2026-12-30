import { apiPost, withMockFallback } from './request';

export interface CartProductCheck {
  id: string;
  /** false = deleted or no longer sold. */
  available: boolean;
  price: number;
  stock: number;
}

/** POST /products/cart-check — today's price and stock. null = no backend to ask, so nothing to correct. */
export function checkCartProducts(ids: string[]): Promise<CartProductCheck[] | null> {
  return withMockFallback<CartProductCheck[] | null>(
    'POST /products/cart-check',
    () => apiPost<CartProductCheck[]>('/products/cart-check', { ids }),
    () => null,
  );
}
