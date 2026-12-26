import { ValidationError } from '../../lib/errors'
import { assertCouponMakesSense, Coupon, parseCouponChange, parseNewCoupon } from './coupon.model'

// Orders that count as a use: every one that wasn't cancelled.
const include = { _count: { select: { orders: { where: { status: { not: 'cancelled' as const } } } } } }

function shape<T extends { _count: { orders: number } }>({ _count, ...coupon }: T) {
  return { ...coupon, usedCount: _count.orders }
}

function duplicateCode(error: any): never {
  if (error?.code === 'P2002') throw new ValidationError('มีโค้ดนี้อยู่แล้ว กรุณาใช้ชื่ออื่น')
  throw error
}

export const couponRepository = {
  findMany: async () => (await Coupon.findMany({ include, orderBy: { createdAt: 'desc' } })).map(shape),

  findById: async (id: string) => {
    const coupon = await Coupon.findUnique({ where: { id }, include })
    return coupon ? shape(coupon) : null
  },

  create: async (body: unknown) => {
    const data = parseNewCoupon(body)
    assertCouponMakesSense(data)
    return shape(await Coupon.create({ data, include }).catch(duplicateCode))
  },

  update: async (id: string, body: unknown) => {
    const data = parseCouponChange(body)
    const current = await Coupon.findUnique({ where: { id } })
    if (!current) throw new ValidationError('ไม่พบโค้ดส่วนลดนี้')
    assertCouponMakesSense({ ...current, ...data })
    return shape(await Coupon.update({ where: { id }, data, include }).catch(duplicateCode))
  },

  remove: (id: string) => Coupon.delete({ where: { id } }),
}
