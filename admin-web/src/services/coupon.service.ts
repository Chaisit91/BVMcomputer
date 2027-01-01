import { api, nullIfNotFound } from '../lib/api'
import { deriveCouponStatus } from '../lib/couponStatus'
import { toLocalInput } from '../lib/localDateTime'
import type { CouponFormValues } from '../schemas/coupon.schema'
import type { Coupon } from '../types/coupon'

function mapCouponFromApi(raw: any): Coupon {
  const coupon = {
    id: raw.id,
    code: raw.code,
    discountType: raw.discountType,
    discountValue: Number(raw.discountValue),
    minSubtotal: Number(raw.minSubtotal),
    maxDiscount: raw.maxDiscount === null || raw.maxDiscount === undefined ? null : Number(raw.maxDiscount),
    usageLimit: raw.usageLimit,
    perCustomerLimit: raw.perCustomerLimit,
    usedCount: raw.usedCount,
    startDate: toLocalInput(raw.startDate),
    endDate: toLocalInput(raw.endDate),
    active: raw.active,
  }
  return { ...coupon, status: deriveCouponStatus(coupon) }
}

function toApi(data: CouponFormValues) {
  return {
    ...data,
    // A cap only means something for percentages; left over from switching type it would cut a fixed discount.
    maxDiscount: data.discountType === 'percent' ? data.maxDiscount : null,
    startDate: new Date(data.startDate).toISOString(),
    endDate: new Date(data.endDate).toISOString(),
  }
}

export function getCoupons(): Promise<Coupon[]> {
  return api.get('/coupons').then((res) => res.data.map(mapCouponFromApi))
}

export function getCouponDetail(id: string): Promise<Coupon | null> {
  return api
    .get(`/coupons/${id}`)
    .then((res) => mapCouponFromApi(res.data))
    .catch(nullIfNotFound)
}

export function createCoupon(data: CouponFormValues): Promise<{ id: string }> {
  return api.post('/coupons', toApi(data)).then((res) => ({ id: res.data.id }))
}

/** Sends only what was changed on screen: a form left open must not switch a disabled code back on. */
export function saveCoupon(id: string, data: CouponFormValues, changed: Partial<Record<keyof CouponFormValues, unknown>>): Promise<void> {
  const keys = new Set(Object.keys(changed).filter((key) => changed[key as keyof CouponFormValues]))
  if (keys.has('discountType')) keys.add('maxDiscount')
  const edited = Object.fromEntries(Object.entries(toApi(data)).filter(([key]) => keys.has(key)))
  return api.put(`/coupons/${id}`, edited).then(() => undefined)
}

export function updateCouponActive(id: string, active: boolean): Promise<void> {
  return api.put(`/coupons/${id}`, { active }).then(() => undefined)
}

export function deleteCoupon(id: string): Promise<void> {
  return api.delete(`/coupons/${id}`).then(() => undefined)
}
