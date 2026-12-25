export type CategoryIconKey =
  | 'cpu'
  | 'desktop'
  | 'motherboard'
  | 'gpu'
  | 'ram'
  | 'storage'
  | 'psu'
  | 'case'
  | 'cooling'
  | 'keyboard'
  | 'mouse'
  | 'headset'
  | 'monitor'
  | 'accessory';

export interface Category {
  id: string;
  name: string;
  slug: string;
  icon: CategoryIconKey;
}

export type ProductBadge = 'sale' | 'new' | 'bestseller' | 'hot';

export interface Product {
  id: string;
  name: string;
  slug: string;
  price: number;
  originalPrice?: number;
  category: CategoryIconKey;
  /** Real routable category slug (e.g. "desktop-pc") — `category` is only an icon lookup key and
   * can't be used to link to the product's page (e.g. it has no "pc-sets" value at all). */
  categorySlug?: string;
  badge?: ProductBadge;
  rating?: number;
  reviewCount?: number;
  /** Optional extras — populated where the source data has them (e.g. the product detail page), used by the cart drawer. */
  brand?: string;
  skuCode?: string;
  imageUrl?: string;
  /** Short "key spec" line (e.g. "CORE i7 · 3.4GHz · 20C 28T") for the cart/checkout item list. */
  shortSpec?: string;
  /** Units actually ordered — sent only by the best-sellers list (GET /products/best-sellers). */
  soldCount?: number;
}

/** Upsell item in the cart drawer's "สินค้าที่คุณอาจสนใจ" section — a Product plus a short type line. */
export interface CartRecommendationItem extends Product {
  /** Short product-type line shown under the name, e.g. "Air Cooler", "SSD M.2 NVMe". */
  subtitle: string;
}

export interface PromoBanner {
  id: string;
  title: string;
  tag: string;
  tagColor: 'red' | 'yellow';
  gradient: string;
  href: string;
  imageUrl?: string;
}

/** One slide of the homepage's left/right mini-promo sliders — see DualPromoSection. */
export interface MiniPromoBanner {
  id: string;
  title: string;
  tag: string;
  tagColor: 'red' | 'yellow';
  subtitle: string;
  linkLabel: string;
  gradient: string;
  href: string;
  imageUrl?: string;
}

export interface SpecialDeal {
  id: string;
  name: string;
  slug: string;
  price: number;
  originalPrice: number;
  discountPercent: number;
  category: CategoryIconKey;
  /** Real routable category slug (e.g. "desktop-pc") — see Product.categorySlug. */
  categorySlug?: string;
  stockLeft: number;
  /** 0–100, how much of the deal's stock has already sold — drives the progress bar. */
  soldPercent: number;
  /** Seconds left on the shared "Special deals" countdown at the moment this data was loaded. */
  endsInSeconds: number;
  /** Real product photo, once available — falls back to the category icon when absent. */
  image?: string;
}
