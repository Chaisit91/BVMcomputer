import { z } from 'zod'
import { prisma } from '../../lib/prisma'
import { ValidationError } from '../../lib/errors'
import type { Coupon as CouponRecord } from '../../../generated/prisma'

export const Coupon = prisma.coupon
export type { CouponRecord }

const MAX_BAHT = 99_999_999
const money = (label: string) => z.number(`${label}ต้องเป็นตัวเลข`).min(0, `${label}ต้องไม่ติดลบ`).max(MAX_BAHT, `${label}มากเกินไป`)
const limit = z.number().int('จำนวนครั้งต้องเป็นจำนวนเต็ม').min(1, 'จำนวนครั้งต้องอย่างน้อย 1').max(1_000_000, 'จำนวนครั้งมากเกินไป').nullable()

const couponSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{3,30}$/, 'โค้ดใช้ได้เฉพาะ A-Z, 0-9, - และ _ ความยาว 3-30 ตัว'),
  discountType: z.enum(['fixed', 'percent']),
  discountValue: z.number('กรุณาระบุมูลค่าส่วนลด').positive('มูลค่าส่วนลดต้องมากกว่า 0').max(MAX_BAHT, 'มูลค่าส่วนลดมากเกินไป'),
  minSubtotal: money('ยอดซื้อขั้นต่ำ').optional(),
  maxDiscount: z.number().positive('ส่วนลดสูงสุดต้องมากกว่า 0').max(MAX_BAHT, 'ส่วนลดสูงสุดมากเกินไป').nullable().optional(),
  usageLimit: limit.optional(),
  perCustomerLimit: limit.optional(),
  startDate: z.coerce.date('กรุณาระบุวันและเวลาเริ่มต้น'),
  endDate: z.coerce.date('กรุณาระบุวันและเวลาสิ้นสุด'),
  active: z.boolean().optional(),
})

type CouponInput = z.infer<typeof couponSchema>

function check<T extends Partial<CouponInput>>(result: { success: true; data: T } | { success: false; error: z.ZodError }): T {
  if (!result.success) throw new ValidationError(result.error.issues.map((issue) => issue.message).join('; '))
  return result.data
}

/** Rules that need two fields, checked against the row as it will be after the change. */
export function assertCouponMakesSense(coupon: {
  discountType: string; discountValue: unknown; startDate: Date; endDate: Date; usageLimit?: number | null; perCustomerLimit?: number | null
}) {
  if (coupon.discountType === 'percent' && Number(coupon.discountValue) > 100) throw new ValidationError('ส่วนลดแบบเปอร์เซ็นต์ต้องไม่เกิน 100')
  if (coupon.endDate <= coupon.startDate) throw new ValidationError('วันสิ้นสุดต้องอยู่หลังวันเริ่มต้น')
  if (coupon.usageLimit != null && coupon.perCustomerLimit != null && coupon.perCustomerLimit > coupon.usageLimit) {
    throw new ValidationError('จำนวนครั้งต่อลูกค้าต้องไม่เกินจำนวนครั้งทั้งหมด')
  }
}

export const parseNewCoupon = (body: unknown) => check(couponSchema.safeParse(body))
export const parseCouponChange = (body: unknown) => check(couponSchema.partial().safeParse(body))
