import type { CatalogCategory } from '../../generated/prisma'

// Our enum values are already frontendweb's slugs verbatim except these two
// bundle types, which it spells with a hyphen (see its productCategorySlugs
// in frontendweb/src/data/catalog.ts: 'desktop-pc', 'pc-sets').
const TO_SLUG: Record<CatalogCategory, string> = {
  cpu: 'cpu',
  gpu: 'gpu',
  motherboard: 'motherboard',
  ram: 'ram',
  storage: 'storage',
  case: 'case',
  psu: 'psu',
  cooling: 'cooling',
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
  return FROM_SLUG[slug]
}
