import type { ProductBadge } from '../../generated/prisma'

// Category-level product types (CpuProduct, GpuProduct, ...) use a 3-value
// Thai badge union (แนะนำ/สินค้าขายดี/ใหม่) with no equivalent for our
// 'sale'/'hot' — those only ever show up as the English homepage badge
// (Product.badge in homeApi's mock). `isRecommended` wins when true and no
// badge covers it, since "แนะนำ" has no direct ProductBadge counterpart.
export function toCategoryBadge(badge: ProductBadge | null, isRecommended: boolean): string | undefined {
  if (badge === 'bestseller') return 'สินค้าขายดี'
  if (badge === 'new') return 'ใหม่'
  if (isRecommended) return 'แนะนำ'
  return undefined
}

// Homepage Product.badge — matches mockData.ts's English slugs directly.
export function toHomeBadge(badge: ProductBadge | null): string | undefined {
  return badge ?? undefined
}
