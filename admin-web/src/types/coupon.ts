export type CouponDiscountType = 'fixed' | 'percent'
export type CouponStatus = 'active' | 'inactive' | 'expired'

export interface Coupon {
  id: string
  code: string
  discountType: CouponDiscountType
  discountValue: number
  minSubtotal: number
  maxDiscount: number | null
  startDate: string
  endDate: string
  active: boolean
  // Derived from active + endDate, same rule as Banner — not a stored field.
  status: CouponStatus
}
