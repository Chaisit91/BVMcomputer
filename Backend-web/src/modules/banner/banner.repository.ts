import { Banner, assertValidBannerDates } from './banner.model'
import type { BannerType } from '../../../generated/prisma'

export const bannerRepository = {
  findMany: () => Banner.findMany(),
  findById: (id: string) => Banner.findUnique({ where: { id } }),

  // Public storefront read: only banners currently inside their scheduled
  // window — `active` alone isn't enough, since a banner can be toggled on
  // ahead of its own startDate to stage it for later.
  findActive: (type?: BannerType) => {
    const now = new Date()
    return Banner.findMany({
      where: { active: true, startDate: { lte: now }, endDate: { gte: now }, ...(type ? { type } : {}) },
      orderBy: { startDate: 'desc' },
    })
  },
  create: (data: any) => {
    const coercedDates = assertValidBannerDates(data)
    return Banner.create({ data: { ...data, ...coercedDates } })
  },
  update: (id: string, data: any) => {
    const coercedDates = assertValidBannerDates(data)
    return Banner.update({ where: { id }, data: { ...data, ...coercedDates } })
  },
  remove: (id: string) => Banner.delete({ where: { id } }),

  setImage: (id: string, image: { url: string; format: string }) =>
    Banner.update({ where: { id }, data: { imageUrl: image.url, imageFormat: image.format } }),

  clearImage: (id: string) => Banner.update({ where: { id }, data: { imageUrl: '', imageFormat: '' } }),
}
