export type CouponDiscountType = 'fixed' | 'percent'
export type CouponStatus = 'active' | 'scheduled' | 'inactive' | 'used_up' | 'expired'

export interface Coupon {
  id: string
  code: string
  discountType: CouponDiscountType
  discountValue: number
  minSubtotal: number
  maxDiscount: number | null
  /** null = no limit. */
  usageLimit: number | null
  perCustomerLimit: number | null
  /** Orders that used it, cancelled ones not counted. */
  usedCount: number
  startDate: string
  endDate: string
  active: boolean
  // Derived (lib/couponStatus.ts) — not a stored field.
  status: CouponStatus
}
