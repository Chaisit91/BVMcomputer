import { z } from 'zod'

export const couponFormSchema = z
  .object({
    code: z.string().min(1, 'กรุณากรอกโค้ดส่วนลด'),
    discountType: z.enum(['fixed', 'percent']),
    discountValue: z.number().min(0, 'มูลค่าส่วนลดต้องไม่ติดลบ'),
    minSubtotal: z.number().min(0, 'ยอดซื้อขั้นต่ำต้องไม่ติดลบ'),
    maxDiscount: z.number().min(0).nullable(),
    startDate: z.string().min(1, 'กรุณาระบุวันเริ่มต้น'),
    endDate: z.string(),
    active: z.boolean(),
  })
  .refine((data) => data.discountType !== 'percent' || data.discountValue <= 100, {
    message: 'ส่วนลดแบบเปอร์เซ็นต์ต้องไม่เกิน 100',
    path: ['discountValue'],
  })

export type CouponFormValues = z.infer<typeof couponFormSchema>
