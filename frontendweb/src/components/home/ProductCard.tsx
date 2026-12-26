import type { MouseEvent } from 'react';
import { FiShoppingCart } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import { useAppDispatch } from '../../app/hooks';
import { addToCart } from '../../features/cart/cartSlice';
import { Badge } from '../ui/Badge';
import { IconButton } from '../ui/IconButton';
import { PriceTag } from '../ui/PriceTag';
import { categoryIcons } from './categoryIcons';
import { cn } from '../../lib/cn';
import type { Product } from '../../types';

/** Real product photo when the admin has uploaded one — a branded icon tile otherwise. */
function ProductThumb({ product }: { product: Product }) {
  const Icon = categoryIcons[product.category];
  return (
    <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-t-lg bg-white">
      {product.imageUrl ? (
        <img src={product.imageUrl} alt={product.name} loading="lazy" decoding="async" className="h-full w-full object-contain" />
      ) : (
        <Icon size={36} className="text-slate-300" aria-hidden="true" />
      )}
      {product.badge && <Badge tone={product.badge} className="absolute left-1.5 top-1.5 px-1.5 py-0.5 text-[10px]" />}
    </div>
  );
}

export function ProductCard({ product, className }: { product: Product; className?: string }) {
  const dispatch = useAppDispatch();

  const handleAddToCart = (event: MouseEvent) => {
    // The card itself links to the product page — don't also navigate on this click.
    event.preventDefault();
    event.stopPropagation();
    dispatch(addToCart(product));
  };

  const cardClass = cn(
    'group flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white transition-shadow hover:shadow-card',
    className,
  );

  const body = (
    <>
      <ProductThumb product={product} />
      <div className="flex flex-1 flex-col gap-1.5 p-2">
        <h3 className="line-clamp-2 min-h-[2rem] text-xs font-medium text-ink">{product.name}</h3>
        {product.soldCount ? <p className="text-[11px] text-slate-500">ขายแล้ว {product.soldCount.toLocaleString('th-TH')} ชิ้น</p> : null}
        <div className="mt-auto flex items-center justify-between gap-1">
          <PriceTag price={product.price} originalPrice={product.originalPrice} size="xs" />
          <IconButton
            icon={<FiShoppingCart size={14} />}
            label={`เพิ่ม ${product.name} ลงตะกร้า`}
            variant="light"
            className="h-7 w-7 shrink-0 bg-slate-100 hover:bg-brand hover:text-white"
            onClick={handleAddToCart}
          />
        </div>
      </div>
    </>
  );

  if (!product.categorySlug) {
    return <div className={cardClass}>{body}</div>;
  }

  return (
    <Link to={`/product/${product.categorySlug}/${product.id}`} className={cardClass}>
      {body}
    </Link>
  );
}
