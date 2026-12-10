import { z } from 'zod'

export const bannerFormSchema = z.object({
  name: z.string().min(1, 'กรุณากรอกชื่อแบนเนอร์'),
  type: z.enum(['hero', 'promo', 'popup']),
  targetLink: z.string(),
  startDate: z.string().min(1, 'กรุณาระบุวันเริ่มต้น'),
  endDate: z.string(),
  active: z.boolean(),
  // Storefront card copy — shown on the promo card before/instead of an image.
  tag: z.string(),
  tagColor: z.enum(['red', 'yellow', '']),
  previewTone: z.string(),
})

export type BannerFormValues = z.infer<typeof bannerFormSchema>
