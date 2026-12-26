import { z } from 'zod'

const limit = z.number('กรุณากรอกเป็นตัวเลข').int('ต้องเป็นจำนวนเต็ม').min(1, 'ต้องอย่างน้อย 1 ครั้ง').nullable()

// Same rules as Backend-web coupon.model.ts, so mistakes show beside the field instead of after saving.
export const couponFormSchema = z
  .object({
    code: z.string().regex(/^[A-Z0-9_-]{3,30}$/, 'ใช้ได้เฉพาะ A-Z, 0-9, - และ _ ความยาว 3-30 ตัว'),
    discountType: z.enum(['fixed', 'percent']),
    discountValue: z.number('กรุณาระบุมูลค่าส่วนลด').positive('มูลค่าส่วนลดต้องมากกว่า 0'),
    minSubtotal: z.number('กรุณากรอกเป็นตัวเลข').min(0, 'ยอดซื้อขั้นต่ำต้องไม่ติดลบ'),
    maxDiscount: z.number('กรุณากรอกเป็นตัวเลข').positive('ส่วนลดสูงสุดต้องมากกว่า 0').nullable(),
    usageLimit: limit,
    perCustomerLimit: limit,
    startDate: z.string().min(1, 'กรุณาระบุวันและเวลาเริ่มต้น'),
    endDate: z.string().min(1, 'กรุณาระบุวันและเวลาสิ้นสุด'),
    active: z.boolean(),
  })
  .refine((data) => data.discountType !== 'percent' || data.discountValue <= 100, {
    message: 'ส่วนลดแบบเปอร์เซ็นต์ต้องไม่เกิน 100',
    path: ['discountValue'],
  })
  .refine((data) => !data.startDate || !data.endDate || new Date(data.endDate) > new Date(data.startDate), {
    message: 'วันสิ้นสุดต้องอยู่หลังวันเริ่มต้น',
    path: ['endDate'],
  })

export type CouponFormValues = z.infer<typeof couponFormSchema>
