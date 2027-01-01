import { pick } from '../../lib/pick'
import { Banner, assertValidBannerDates } from './banner.model'
import type { BannerType } from '../../../generated/prisma'

// The picture is set by the upload route only, never by an address in the form.
const BANNER_FIELDS = ['name', 'type', 'targetLink', 'startDate', 'endDate', 'active', 'tag', 'tagColor', 'subtitle', 'linkLabel', 'sortOrder', 'categorySlug', 'previewTone']

export const bannerRepository = {
  findMany: () => Banner.findMany(),
  findById: (id: string) => Banner.findUnique({ where: { id } }),

  // Public storefront read: a banner shows while its switch is on, for as long as it exists — it never
  // expires on a date. Taking it down means switching it off, deleting it, or replacing its picture.
  // (startDate/endDate are still stored, but no longer decide what the storefront shows.)
  findActive: (type?: BannerType, categorySlug?: string) => {
    return Banner.findMany({
      where: {
        active: true,
        ...(type ? { type } : {}),
        ...(categorySlug ? { categorySlug } : {}),
      },
      // sortOrder lets an admin pin a deliberate slide order (used by the mini-promo sliders);
      // every banner defaults to 0, so other types keep their old startDate-desc ordering.
      orderBy: [{ sortOrder: 'asc' }, { startDate: 'desc' }],
    })
  },
  create: (data: any) => {
    const coercedDates = assertValidBannerDates(data)
    return Banner.create({ data: { ...(pick(data, BANNER_FIELDS) as any), ...coercedDates } })
  },
  update: (id: string, data: any) => {
    const coercedDates = assertValidBannerDates(data)
    return Banner.update({ where: { id }, data: { ...pick(data, BANNER_FIELDS), ...coercedDates } })
  },
  remove: (id: string) => Banner.delete({ where: { id } }),

  setImage: (id: string, image: { url: string; format: string }) =>
    Banner.update({ where: { id }, data: { imageUrl: image.url, imageFormat: image.format } }),

  clearImage: (id: string) => Banner.update({ where: { id }, data: { imageUrl: '', imageFormat: '' } }),
}
