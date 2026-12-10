import { api } from '../lib/api'
import { deriveCouponStatus } from '../lib/couponStatus'
import type { CouponFormValues } from '../schemas/coupon.schema'
import type { Coupon } from '../types/coupon'

function mapCouponFromApi(raw: any): Coupon {
  return {
    id: raw.id,
    code: raw.code,
    discountType: raw.discountType,
    discountValue: Number(raw.discountValue),
    minSubtotal: Number(raw.minSubtotal),
    maxDiscount: raw.maxDiscount === null || raw.maxDiscount === undefined ? null : Number(raw.maxDiscount),
    startDate: raw.startDate ? raw.startDate.split('T')[0] : '',
    endDate: raw.endDate ? raw.endDate.split('T')[0] : '',
    active: raw.active,
    status: deriveCouponStatus(raw.active, raw.endDate),
  }
}

export function getCoupons(): Promise<Coupon[]> {
  return api.get('/coupons').then((res) => res.data.map(mapCouponFromApi))
}

export function getCouponDetail(id: string): Promise<Coupon | null> {
  return api
    .get(`/coupons/${id}`)
    .then((res) => mapCouponFromApi(res.data))
    .catch(() => null)
}

export function createCoupon(data: CouponFormValues): Promise<{ id: string }> {
  return api.post('/coupons', data).then((res) => ({ id: res.data.id }))
}

export function saveCoupon(id: string, data: CouponFormValues): Promise<void> {
  return api.put(`/coupons/${id}`, data).then(() => undefined)
}

export function updateCouponActive(id: string, active: boolean): Promise<void> {
  return api.put(`/coupons/${id}`, { active }).then(() => undefined)
}

export function deleteCoupon(id: string): Promise<void> {
  return api.delete(`/coupons/${id}`).then(() => undefined)
}
