import type { MouseEvent } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { addToCart } from '../../features/cart/cartSlice';
import { showAddedNotice } from '../../features/cart/cartUiSlice';
import type { CategoryIconKey } from '../../types';

interface CartableProduct {
  id: string;
  name: string;
  price: number;
  brand?: string;
  imageUrl?: string;
}

/**
 * Click handler for the cart button inside a product card/row. The card itself is a
 * <Link>, so the click must not also navigate to the product page.
 * Signed in: the item goes in and the dark "added" notice shows (same one as the PC builder), pointing
 * the customer to the cart icon top-right. Signed out: purchaseGuard opens the login dialog instead, so no notice.
 */
export function useAddCategoryProductToCart(product: CartableProduct, category: CategoryIconKey, categoryTitle: string) {
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);

  return (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dispatch(
      addToCart({
        id: product.id,
        name: product.name,
        slug: product.id,
        price: product.price,
        category,
        brand: product.brand,
        imageUrl: product.imageUrl,
      }),
    );
    if (isAuthenticated) dispatch(showAddedNotice(categoryTitle));
  };
}
