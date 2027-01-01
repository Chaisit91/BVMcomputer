import { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FiMinus, FiPlus, FiShoppingCart, FiTrash2 } from 'react-icons/fi';
import { Container } from '../../components/ui/Container';
import { CartServiceHighlights } from '../../components/cart/CartServiceHighlights';
import { categoryIcons } from '../../components/home/categoryIcons';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { isUnavailable, refreshCart, removeFromCart, setQuantity, setSelected } from '../../features/cart/cartSlice';
import { clearBuyNow } from '../../features/checkout/checkoutSlice';
import { selectCartItems, selectCheckoutItems } from '../../features/cart/cartSelectors';
import { formatTHB } from '../../lib/format';
import { cn } from '../../lib/cn';
import { useRequireLogin } from '../../hooks/useRequireLogin';

// Displayed product prices already include VAT, so the pre-tax price and the
// tax itself are both backed out of that VAT-inclusive total for display.
const VAT_RATE = 0.07;

export function CartPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const requireLogin = useRequireLogin();
  const items = useAppSelector(selectCartItems);

  const selectedItems = useAppSelector(selectCheckoutItems);
  const selectAllRef = useRef<HTMLInputElement>(null);

  // Prices and stock may have moved since these were added — check each time the cart opens.
  useEffect(() => {
    void dispatch(refreshCart());
  }, [dispatch]);

  const buyable = items.filter((item) => !isUnavailable(item));
  const allSelected = buyable.length > 0 && selectedItems.length === buyable.length;
  const someSelected = selectedItems.length > 0 && !allSelected;

  useEffect(() => {
    if (selectAllRef.current) selectAllRef.current.indeterminate = someSelected;
  }, [someSelected]);

  const subtotal = selectedItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const preVatSubtotal = subtotal / (1 + VAT_RATE);
  const vatAmount = subtotal - preVatSubtotal;

  return (
    <section className="bg-slate-50 py-6">
      <Container>

        {/* Title row */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-ink">ตะกร้าสินค้า</h1>
            <span className="rounded-md bg-brand px-2.5 py-1 text-xs font-semibold text-white">
              {items.reduce((sum, item) => sum + item.quantity, 0)} รายการ
            </span>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-100 bg-white py-20 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-50 text-slate-300">
              <FiShoppingCart size={30} aria-hidden="true" />
            </span>
            <p className="text-base font-semibold text-ink">ตะกร้าสินค้าของคุณว่างเปล่า</p>
            <p className="text-sm text-slate-400">เลือกซื้อสินค้าที่ถูกใจแล้วมาเจอกันตรงนี้</p>
            <Link
              to="/"
              className="mt-2 rounded-md bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
            >
              เลือกซื้อสินค้าต่อ
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
            {/* Left: product list */}
            <div className="flex flex-col gap-4">
              <div className="rounded-2xl border border-slate-100 bg-white p-5">
                <div className="flex items-center gap-3 border-b border-slate-100 pb-3 text-sm">
                  <input
                    ref={selectAllRef}
                    type="checkbox"
                    checked={allSelected}
                    onChange={() => dispatch(setSelected({ selected: !allSelected }))}
                    className="h-4 w-4 rounded border-slate-300 text-brand focus:ring-brand"
                    aria-label="เลือกสินค้าทั้งหมด"
                  />
                  <span className="font-medium text-ink">เลือกทั้งหมด ({items.length})</span>
                </div>

                <div className="flex flex-col">
                  {items.map((item, index) => {
                    const { product, quantity, stock, notice } = item;
                    const unavailable = isUnavailable(item);
                    const Icon = categoryIcons[product.category];
                    return (
                      <div
                        key={product.id}
                        className={cn(
                          'flex flex-wrap items-center gap-4 py-4 sm:flex-nowrap',
                          index !== items.length - 1 && 'border-b border-slate-100',
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={!item.unselected && !unavailable}
                          disabled={unavailable}
                          onChange={(e) => dispatch(setSelected({ productId: product.id, selected: e.target.checked }))}
                          className="h-4 w-4 shrink-0 rounded border-slate-300 text-brand focus:ring-brand"
                          aria-label={`เลือก ${product.name}`}
                        />

                        <div className="flex h-20 w-20 shrink-0 items-center justify-center">
                          {product.imageUrl ? (
                            <img
                              src={product.imageUrl}
                              alt={product.name}
                              className="h-full w-full object-contain object-center"
                            />
                          ) : (
                            <Icon size={52} className="text-slate-300" aria-hidden="true" />
                          )}
                        </div>

                        <div className="min-w-[160px] flex-1">
                          <p className="line-clamp-2 text-sm font-semibold text-ink">{product.name}</p>
                          {(product.brand || product.skuCode) && (
                            <p className="mt-0.5 text-xs text-slate-400">
                              {product.brand}
                              {product.brand && product.skuCode ? ' · ' : ''}
                              {product.skuCode ? `SKU: ${product.skuCode}` : ''}
                            </p>
                          )}
                          <p className="mt-1 text-xs text-slate-400 sm:hidden">{formatTHB(product.price)} / ชิ้น</p>
                          {notice && (
                            <p className={cn('mt-1 text-xs font-medium', unavailable ? 'text-red-600' : 'text-amber-600')}>{notice}</p>
                          )}
                        </div>

                        <span className="hidden w-24 shrink-0 text-[16px] font-semibold text-slate-700 sm:block">
                          {formatTHB(product.price)}
                        </span>

                        <div className="flex shrink-0 items-center gap-2 rounded-md border border-slate-200 px-1 py-1">
                          <button
                            type="button"
                            aria-label="ลดจำนวน"
                            disabled={unavailable || quantity <= 1}
                            onClick={() => dispatch(setQuantity({ productId: product.id, quantity: quantity - 1 }))}
                            className="flex h-7 w-7 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30"
                          >
                            <FiMinus size={13} aria-hidden="true" />
                          </button>
                          <span className="w-5 text-center text-sm font-semibold text-ink">{quantity}</span>
                          <button
                            type="button"
                            aria-label="เพิ่มจำนวน"
                            disabled={unavailable || (stock !== undefined && quantity >= stock)}
                            onClick={() => dispatch(setQuantity({ productId: product.id, quantity: quantity + 1 }))}
                            className="flex h-7 w-7 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30"
                          >
                            <FiPlus size={13} aria-hidden="true" />
                          </button>
                        </div>

                        <span className="w-24 shrink-0 text-right text-[17px] font-bold text-brand">
                          {formatTHB(product.price * quantity)}
                        </span>

                        <button
                          type="button"
                          aria-label={`นำ ${product.name} ออกจากตะกร้า`}
                          onClick={() => dispatch(removeFromCart(product.id))}
                          className="shrink-0 text-slate-500 transition-colors hover:text-brand"
                        >
                          <FiTrash2 size={16} aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right: order summary */}
            <div className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
              <div className="rounded-2xl border border-slate-100 bg-white p-5">
                <h2 className="text-base font-bold text-ink">สรุปคำสั่งซื้อ</h2>

                <div className="mt-4 flex flex-col gap-2.5 text-sm">
                  <div className="flex items-center justify-between text-slate-500">
                    <span>ค่าจัดส่ง:</span>
                    <span className="font-medium text-ink">คำนวณตอนชำระเงิน</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-500">
                    <span>ราคาก่อนภาษี:</span>
                    <span className="font-medium text-ink">{formatTHB(preVatSubtotal)}</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-500">
                    <span>ภาษี VAT 7%:</span>
                    <span className="font-medium text-ink">{formatTHB(vatAmount)}</span>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="text-sm font-semibold text-ink">ยอดรวมทั้งหมด</span>
                  <span className="text-xl font-extrabold text-brand">{formatTHB(subtotal)}</span>
                </div>

                <button
                  type="button"
                  disabled={selectedItems.length === 0}
                  onClick={() => {
                    if (!requireLogin()) return;
                    // Checking out the cart — drop any earlier "ซื้อเลย" item so checkout uses the cart.
                    dispatch(clearBuyNow());
                    navigate('/checkout');
                  }}
                  className="mt-4 flex h-12 w-full items-center justify-center gap-1.5 rounded-md bg-brand text-sm font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ดำเนินการสั่งซื้อ →
                </button>
              </div>

              <CartServiceHighlights />
            </div>
          </div>
        )}
      </Container>
    </section>
  );
}
