import type { CatalogCategory } from '../../../generated/prisma'

// The slots of a PC build — the storefront's PC-builder steps and upgrade keys.
// Every slot but cooling is one product category; the cooling slot is the CPU
// cooler and takes air coolers (ซิงค์ลม) and liquid coolers (ชุดน้ำ). Case fans
// (category `cooling`, shown as พัดลม) fill no slot.
export const SHOP_PART_CATEGORIES = ['cpu', 'gpu', 'motherboard', 'ram', 'storage', 'psu', 'case', 'cooling'] as const
export type ShopPartCategory = (typeof SHOP_PART_CATEGORIES)[number]

const SLOT_CATEGORIES: Record<ShopPartCategory, CatalogCategory[]> = {
  cpu: ['cpu'], gpu: ['gpu'], motherboard: ['motherboard'], ram: ['ram'],
  storage: ['storage'], psu: ['psu'], case: ['case'],
  cooling: ['air_cooler', 'liquid_cooler'],
}

/** The product categories that can fill a slot. */
export function categoriesOfSlot(slot: ShopPartCategory): CatalogCategory[] {
  return SLOT_CATEGORIES[slot]
}

/** The slot a product of this category fills, if any. */
export function slotOf(category: CatalogCategory): ShopPartCategory | undefined {
  return SHOP_PART_CATEGORIES.find((slot) => SLOT_CATEGORIES[slot].includes(category))
}

/** Thai names, as customers read them in check titles. */
export const PART_LABELS: Record<ShopPartCategory, string> = {
  cpu: 'CPU', gpu: 'การ์ดจอ', motherboard: 'เมนบอร์ด', ram: 'แรม',
  storage: 'สตอเรจ', psu: 'พาวเวอร์ซัพพลาย', case: 'เคส', cooling: 'ชุดระบายความร้อน CPU',
}
