import { assertValidCouponDates, Coupon } from './coupon.model'

export const couponRepository = {
  findMany: () => Coupon.findMany({ orderBy: { createdAt: 'desc' } }),
  findById: (id: string) => Coupon.findUnique({ where: { id } }),
  findByCode: (code: string) => Coupon.findUnique({ where: { code: code.toUpperCase() } }),

  create: (data: any) => {
    const coercedDates = assertValidCouponDates(data)
    return Coupon.create({ data: { ...data, ...coercedDates, code: String(data.code).toUpperCase() } })
  },

  update: (id: string, data: any) => {
    const coercedDates = assertValidCouponDates(data)
    return Coupon.update({
      where: { id },
      data: { ...data, ...coercedDates, ...(data.code ? { code: String(data.code).toUpperCase() } : {}) },
    })
  },

  remove: (id: string) => Coupon.delete({ where: { id } }),
}
