import type { AiCategory } from './ai.service'

// Shop categories (Product.category / the storefront's upgrade keys) vs the
// PC-builder catalog's. Storage is one shop category but two AI ones.
export const SHOP_PART_CATEGORIES = ['cpu', 'gpu', 'motherboard', 'ram', 'storage', 'psu', 'case', 'cooling'] as const
export type ShopPartCategory = (typeof SHOP_PART_CATEGORIES)[number]

const toAi: Record<ShopPartCategory, AiCategory[]> = {
  cpu: ['cpu'],
  gpu: ['gpu'],
  motherboard: ['motherboard'],
  ram: ['ram'],
  storage: ['ssd', 'hdd'],
  psu: ['psu'],
  case: ['case'],
  cooling: ['cpu_cooler'],
}

export function aiCategoriesFor(category: ShopPartCategory): AiCategory[] {
  return toAi[category]
}

export function shopCategoryOf(category: AiCategory): ShopPartCategory {
  if (category === 'ssd' || category === 'hdd') return 'storage'
  if (category === 'cpu_cooler') return 'cooling'
  return category
}

export function isShopPartCategory(value: string): value is ShopPartCategory {
  return (SHOP_PART_CATEGORIES as readonly string[]).includes(value)
}
