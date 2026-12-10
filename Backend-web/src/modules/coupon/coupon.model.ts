import { z } from 'zod'
import { prisma } from '../../lib/prisma'
import { ValidationError } from '../../lib/errors'
import type { Coupon as CouponRecord } from '../../../generated/prisma'

export const Coupon = prisma.coupon
export type { CouponRecord }

const couponDatesSchema = z
  .object({ startDate: z.coerce.date(), endDate: z.coerce.date() })
  .partial()
  .refine((data) => !data.startDate || !data.endDate || data.endDate > data.startDate, {
    message: 'endDate must be after startDate',
    path: ['endDate'],
  })

// Same reason as banner.model.ts's assertValidBannerDates — a bare
// yyyy-mm-dd string (<input type="date">'s value) passes Zod's coercion but
// Prisma's DateTime column rejects it outright.
export function assertValidCouponDates(data: Record<string, unknown>) {
  const { startDate, endDate } = data
  const result = couponDatesSchema.safeParse({ startDate, endDate })
  if (!result.success) {
    throw new ValidationError(result.error.issues.map((issue) => issue.message).join('; '))
  }
  return result.data
}
