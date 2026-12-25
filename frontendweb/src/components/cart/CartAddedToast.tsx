import { useCallback } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { dismissAddedNotice } from '../../features/cart/cartUiSlice';
import { Toast } from '../ui/Toast';

/**
 * Site-wide "added to cart" notice for the category pages: the same dark bar (with countdown) the PC builder
 * shows, so customers see the item went in and the cart badge top-right went up. Mounted once in Layout.
 */
export function CartAddedToast() {
  const dispatch = useAppDispatch();
  const notice = useAppSelector((state) => state.cartUi.addedNotice);
  const dismiss = useCallback(() => dispatch(dismissAddedNotice()), [dispatch]);

  if (!notice) return null;
  return (
    <Toast
      key={notice.id}
      variant="dark"
      tone="success"
      message={
        <>
          เพิ่มสินค้าในหมวดหมู่ <strong className="font-bold">{notice.categoryTitle}</strong> ลงตะกร้าแล้ว
        </>
      }
      onDismiss={dismiss}
    />
  );
}
