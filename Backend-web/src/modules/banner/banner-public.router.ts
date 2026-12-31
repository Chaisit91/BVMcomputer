import { Router } from 'express'
import type { BannerType } from '../../../generated/prisma'
import { slugToCatalogCategory } from '../../lib/catalogSlug'
import { cached } from '../../lib/responseCache'
import { bannerRepository } from './banner.repository'

export const bannerPublicRouter = Router()

const VALID_TYPES: BannerType[] = [
  'hero',
  'promo',
  'popup',
  'mini_promo_left',
  'mini_promo_right',
  'category_hero',
  'image_banner_left',
  'image_banner_right',
  'wide_banner',
]

bannerPublicRouter.get('/', async (req, res) => {
  const type = VALID_TYPES.includes(req.query.type as BannerType) ? (req.query.type as BannerType) : undefined
  // Looks like a slug or is ignored: anything else would only fill the cache with copies.
  const sent = req.query.categorySlug
  const categorySlug = typeof sent === 'string' && /^[a-z0-9-]{1,30}$/.test(sent) ? sent : undefined
  const load = () => bannerRepository.findActive(type, categorySlug)
  // Only the two shapes the storefront asks for are worth keeping.
  const banners = categorySlug && !slugToCatalogCategory(categorySlug) ? await load() : await cached(req, `banners:${type}:${categorySlug}`, load)
  // Shaped to match frontendweb's PromoBanner contract (title/tag/tagColor/
  // gradient/href) — imageUrl rides along too, for once the storefront is
  // ready to prefer a real image over the CSS-gradient fallback.
  res.json(
    banners.map((banner) => ({
      id: banner.id,
      title: banner.name,
      tag: banner.tag,
      tagColor: banner.tagColor,
      subtitle: banner.subtitle,
      linkLabel: banner.linkLabel,
      gradient: banner.previewTone,
      href: banner.targetLink,
      imageUrl: banner.imageUrl,
    })),
  )
})
