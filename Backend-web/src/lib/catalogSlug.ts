import type { CatalogCategory } from '../../generated/prisma'

// Our enum values are already frontendweb's slugs verbatim except the ones with
// an underscore, which it spells with a hyphen (see its productCategorySlugs in
// frontendweb/src/data/catalog/catalog.ts: 'air-cooler', 'liquid-cooler', 'desktop-pc', 'pc-sets').
const TO_SLUG: Record<CatalogCategory, string> = {
  cpu: 'cpu',
  gpu: 'gpu',
  motherboard: 'motherboard',
  ram: 'ram',
  storage: 'storage',
  case: 'case',
  psu: 'psu',
  cooling: 'cooling',
  air_cooler: 'air-cooler',
  liquid_cooler: 'liquid-cooler',
  desktop_pc: 'desktop-pc',
  promo_set: 'pc-sets',
}

const FROM_SLUG: Record<string, CatalogCategory> = Object.fromEntries(
  Object.entries(TO_SLUG).map(([category, slug]) => [slug, category as CatalogCategory]),
)

export function catalogCategoryToSlug(category: CatalogCategory): string {
  return TO_SLUG[category]
}

export function slugToCatalogCategory(slug: string): CatalogCategory | undefined {
  // Own names only: "__proto__" must not turn into "no category filter".
  return Object.prototype.hasOwnProperty.call(FROM_SLUG, slug) ? FROM_SLUG[slug] : undefined
}

// frontendweb's homepage types (Product/SpecialDeal/CartRecommendationItem)
// key their `category` field off a *different*, smaller vocabulary —
// CategoryIconKey (see frontendweb/src/types/index.ts) — used only to look
// up a nav/card icon, not to route anywhere. It has no "desktop-pc" or
// "pc-sets" entry at all, so both bundle types borrow the closest icon
// (desktop tower, and a generic box for a bundled set) instead.
const TO_ICON_KEY: Record<CatalogCategory, string> = {
  ...TO_SLUG,
  air_cooler: 'cooling',
  liquid_cooler: 'cooling',
  desktop_pc: 'desktop',
  promo_set: 'accessory',
}

export function catalogCategoryToIconKey(category: CatalogCategory): string {
  return TO_ICON_KEY[category]
}
