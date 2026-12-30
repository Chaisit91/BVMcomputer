export type BannerType =
  | 'hero'
  | 'promo'
  | 'popup'
  | 'mini_promo_left'
  | 'mini_promo_right'
  | 'category_hero'
  | 'image_banner_left'
  | 'image_banner_right'
  | 'wide_banner'
export type BannerStatus = 'active' | 'inactive'

export interface Banner {
  id: string
  name: string
  type: BannerType
  targetLink: string
  startDate: string
  endDate: string
  active: boolean
  // The on/off switch (see lib/bannerStatus.ts) — banners never expire on a date.
  status: BannerStatus
  tag: string
  tagColor: 'red' | 'yellow' | ''
  // mini_promo_left/right only — subtitle line and CTA text under the title.
  subtitle: string
  linkLabel: string
  // mini_promo_left/right only — manual slide order within that slider (ascending).
  sortOrder: number
  // category_hero only — which page this banner belongs to (a product category slug, or
  // "build"/"upgrade-pc").
  categorySlug: string
  previewTone: string
  imageUrl: string
  imageWidth: number | null
  imageHeight: number | null
  imageFormat: string
}

export interface BannerSummary {
  totalCount: number
  activeCount: number
  inactiveCount: number
  expiredCount: number
}
