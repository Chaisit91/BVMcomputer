import type { CouponStatus } from '../types/coupon'

// Same derivation as lib/bannerStatus.ts — backend only stores `active`.
export function deriveCouponStatus(active: boolean, endDate: string | null | undefined): CouponStatus {
  if (!active) return 'inactive'
  if (endDate && new Date(endDate) < new Date()) return 'expired'
  return 'active'
}
