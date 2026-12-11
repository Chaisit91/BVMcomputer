import { z } from 'zod'
import { productBadgeSchema } from './productBadge.schema'

const specsSchema = z.object({
  formFactor: z.string(),
  mbSupport: z.string().min(1, 'กรุณาเลือกขนาดเมนบอร์ดที่รองรับ'),
  caseType: z.string().min(1, 'กรุณาเลือกประเภทเคส'),
  sidePanel: z.string().min(1, 'กรุณาเลือกฝาข้าง'),
  dimensions: z.string(),
  weight: z.string(),
  driveBays: z.string(),
  fanSupport: z.string(),
  radiatorSupport: z.string(),
  ioPorts: z.string(),
  warranty: z.string(),
})

export const caseFormSchema = z
  .object({
    sku: z.string(),
    displayCode: z.string().min(1, 'กรุณากรอกรหัสแสดงผล'),
    name: z.string().min(1, 'กรุณากรอกชื่อสินค้า'),
    brand: z.string().min(1, 'กรุณาเลือกแบรนด์'),
    sellingPrice: z.number().min(0, 'ราคาต้องไม่ติดลบ'),
    promoEnabled: z.boolean(),
    promoPrice: z.number().min(0, 'ราคาต้องไม่ติดลบ'),
    stock: z.number().min(0, 'จำนวนต้องไม่ติดลบ'),
    status: z.enum(['active', 'inactive', 'preorder', 'discontinued']),
    specs: specsSchema,
    description: z.string(),
    badge: productBadgeSchema,
    isRecommended: z.boolean().optional(),
  })
  .refine((data) => !data.promoEnabled || data.promoPrice <= data.sellingPrice, {
    message: 'ราคาโปรโมชั่นต้องไม่มากกว่าราคาปกติ',
    path: ['promoPrice'],
  })

export type CaseFormValues = z.infer<typeof caseFormSchema>
