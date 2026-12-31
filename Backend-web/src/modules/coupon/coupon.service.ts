import { ValidationError } from '../../lib/errors'
import { prisma } from '../../lib/prisma'
import type { Prisma } from '../../../generated/prisma'
import { couponRepository } from './coupon.repository'

type Db = Prisma.TransactionClient

const invalid = (message: string) => ({ valid: false as const, discount: 0, message })

async function check(db: Db, rawCode: string, subtotal: number, customerId?: string) {
  const coupon = await db.coupon.findUnique({ where: { code: rawCode.trim().toUpperCase() } })
  if (!coupon) return invalid('ไม่พบโค้ดส่วนลดนี้')

  const now = new Date()
  if (!coupon.active) return invalid('โค้ดนี้ปิดใช้งานแล้ว')
  if (now < coupon.startDate) return invalid('โค้ดนี้ยังไม่ถึงเวลาใช้งาน')
  if (now > coupon.endDate) return invalid('โค้ดนี้หมดอายุแล้ว')
  if (subtotal < Number(coupon.minSubtotal)) return invalid(`ยอดซื้อขั้นต่ำ ${Number(coupon.minSubtotal).toLocaleString()} บาท`)

  // A new address costs nothing to type, so "once per customer" means little until the address is proven.
  if (customerId && !(await db.customer.findUnique({ where: { id: customerId }, select: { emailVerifiedAt: true } }))?.emailVerifiedAt) {
    return invalid('กรุณายืนยันอีเมลก่อนใช้โค้ดส่วนลด')
  }

  const used = { couponId: coupon.id, status: { not: 'cancelled' as const } }
  if (coupon.usageLimit !== null && (await db.order.count({ where: used })) >= coupon.usageLimit) return invalid('โค้ดนี้ถูกใช้ครบจำนวนแล้ว')
  if (coupon.perCustomerLimit !== null && customerId && (await db.order.count({ where: { ...used, customerId } })) >= coupon.perCustomerLimit) {
    return invalid(coupon.perCustomerLimit === 1 ? 'คุณใช้โค้ดนี้ไปแล้ว' : `คุณใช้โค้ดนี้ครบ ${coupon.perCustomerLimit} ครั้งแล้ว`)
  }

  // Percentages are rounded down to whole baht, so totals never end in satang.
  const raw = coupon.discountType === 'fixed' ? Number(coupon.discountValue) : Math.floor((subtotal * Number(coupon.discountValue)) / 100)
  const discount = Math.min(raw, coupon.maxDiscount === null ? Infinity : Number(coupon.maxDiscount), subtotal)
  return { valid: true as const, discount, coupon }
}

export const couponService = {
  list: () => couponRepository.findMany(),
  getById: (id: string) => couponRepository.findById(id),
  create: (data: unknown) => couponRepository.create(data),
  update: (id: string, data: unknown) => couponRepository.update(id, data),
  remove: (id: string) => couponRepository.remove(id),

  // Matches frontendweb's CouponValidationResponse exactly: {valid, discount, message?}.
  validate: async (code: string, subtotal: number, customerId?: string) => {
    const result = await check(prisma, code, subtotal, customerId)
    return result.valid ? { valid: true, discount: result.discount } : result
  },

  /** Inside the order's transaction: locks the coupon first, so two orders at once can't both take the last use. */
  redeem: async (tx: Db, code: string, subtotal: number, customerId: string) => {
    await tx.$queryRaw`SELECT id FROM "Coupon" WHERE code = ${code.trim().toUpperCase()} FOR UPDATE`
    const result = await check(tx, code, subtotal, customerId)
    if (!result.valid) throw new ValidationError(result.message)
    return { id: result.coupon.id, code: result.coupon.code, discount: result.discount }
  },
}
