import { z } from 'zod'
import { ValidationError } from '../lib/errors'

export const PART_SLOTS = ['cpu', 'gpu', 'motherboard', 'ram', 'storage', 'psu', 'case', 'cooling'] as const

const contact = {
  phone: z
    .string()
    .transform((value) => value.replace(/[\s-]/g, ''))
    .refine((value) => /^0\d{8,9}$/.test(value), 'กรุณากรอกเบอร์โทรศัพท์ให้ถูกต้อง'),
  usage: z.string().trim().min(1, 'กรุณาเลือกการใช้งานหลัก').max(100),
  budget: z.number().int().min(500, 'งบประมาณต้องไม่น้อยกว่า 500 บาท').max(10_000_000),
  notes: z.string().trim().max(1000, 'รายละเอียดต้องไม่เกิน 1,000 ตัวอักษร').default(''),
}

const schema = z.discriminatedUnion('type', [
  // Parts already picked in the builder, as product ids. Prices always come from the catalog.
  z.object({ type: z.literal('build'), ...contact, parts: z.partialRecord(z.enum(PART_SLOTS), z.string().min(1)).default({}) }),
  // What the customer knows about their machine now; anything left out is recorded as unknown.
  z.object({ type: z.literal('upgrade'), ...contact, currentParts: z.partialRecord(z.enum(PART_SLOTS), z.string().trim().min(1).max(300)).default({}) }),
])

export function parseServiceRequest(data: unknown) {
  const result = schema.safeParse(data)
  if (!result.success) throw new ValidationError(result.error.issues.map((issue) => issue.message).join('; '))
  return result.data
}
