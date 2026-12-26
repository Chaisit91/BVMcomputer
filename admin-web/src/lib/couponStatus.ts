import type { Coupon, CouponStatus } from '../types/coupon'

type StatusFields = Pick<Coupon, 'active' | 'startDate' | 'endDate' | 'usageLimit' | 'usedCount'>

/** What a customer would run into now; the backend stores only the fields, and applies the same rules. */
export function deriveCouponStatus({ active, startDate, endDate, usageLimit, usedCount }: StatusFields, now = new Date()): CouponStatus {
  if (new Date(endDate) < now) return 'expired'
  if (usageLimit !== null && usedCount >= usageLimit) return 'used_up'
  if (!active) return 'inactive'
  if (new Date(startDate) > now) return 'scheduled'
  return 'active'
}

/** Same sum as Backend-web coupon.service.ts: percentages round down to whole baht, never more than the order. */
export function couponDiscount(coupon: Pick<Coupon, 'discountType' | 'discountValue' | 'minSubtotal' | 'maxDiscount'>, subtotal: number): number {
  if (subtotal < coupon.minSubtotal) return 0
  const raw = coupon.discountType === 'fixed' ? coupon.discountValue : Math.floor((subtotal * coupon.discountValue) / 100)
  return Math.min(raw, coupon.discountType === 'percent' ? (coupon.maxDiscount ?? Infinity) : Infinity, subtotal)
}
