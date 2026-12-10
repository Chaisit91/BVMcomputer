import { couponRepository } from './coupon.repository'

export const couponService = {
  list: () => couponRepository.findMany(),
  getById: (id: string) => couponRepository.findById(id),
  create: (data: unknown) => couponRepository.create(data),
  update: (id: string, data: unknown) => couponRepository.update(id, data),
  remove: (id: string) => couponRepository.remove(id),

  // Matches frontendweb's CouponValidationResponse exactly: {valid, discount, message?}.
  validate: async (code: string, subtotal: number) => {
    const coupon = await couponRepository.findByCode(code)
    if (!coupon) return { valid: false, discount: 0, message: 'ไม่พบโค้ดส่วนลดนี้' }

    const now = new Date()
    if (!coupon.active || now < coupon.startDate || now > coupon.endDate) {
      return { valid: false, discount: 0, message: 'โค้ดนี้หมดอายุหรือยังไม่เปิดใช้งาน' }
    }
    if (subtotal < Number(coupon.minSubtotal)) {
      return { valid: false, discount: 0, message: `ยอดซื้อขั้นต่ำ ${Number(coupon.minSubtotal).toLocaleString()} บาท` }
    }

    const rawDiscount =
      coupon.discountType === 'fixed' ? Number(coupon.discountValue) : (subtotal * Number(coupon.discountValue)) / 100
    const capped = coupon.maxDiscount ? Math.min(rawDiscount, Number(coupon.maxDiscount)) : rawDiscount
    const discount = Math.min(capped, subtotal)
    return { valid: true, discount }
  },
}
