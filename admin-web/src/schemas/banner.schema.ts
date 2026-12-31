import { z } from 'zod'

export const bannerFormSchema = z
  .object({
    // Optional: it is printed over the picture, so leaving it empty shows the picture alone.
    name: z.string(),
    type: z.enum([
      'hero',
      'promo',
      'popup',
      'mini_promo_left',
      'mini_promo_right',
      'category_hero',
      'image_banner_left',
      'image_banner_right',
      'wide_banner',
    ]),
    targetLink: z.string(),
    startDate: z.string().min(1, 'กรุณาระบุวันและเวลาเริ่มต้น'),
    // Required in the database (every banner has a defined campaign window) — must be validated
    // here too, or a blank field silently 400s on submit with nothing shown to the user.
    endDate: z.string().min(1, 'กรุณาระบุวันและเวลาสิ้นสุด'),
    active: z.boolean(),
    // Storefront card copy — shown on the promo card before/instead of an image.
    tag: z.string(),
    tagColor: z.enum(['red', 'yellow', '']),
    // mini_promo_left/right only.
    subtitle: z.string(),
    linkLabel: z.string(),
    sortOrder: z.coerce.number().int(),
    // category_hero only.
    categorySlug: z.string(),
    previewTone: z.string(),
  })
  // Without a page picked, a category_hero banner never matches any page's filter and just
  // silently never shows up anywhere — same silent-gap failure mode as a blank endDate.
  .refine((data) => data.type !== 'category_hero' || data.categorySlug !== '', {
    message: 'กรุณาเลือกหน้าเพจ',
    path: ['categorySlug'],
  })
  .refine((data) => !data.startDate || !data.endDate || new Date(data.endDate) > new Date(data.startDate), {
    message: 'เวลาสิ้นสุดต้องอยู่หลังเวลาเริ่มต้น',
    path: ['endDate'],
  })

export type BannerFormValues = z.infer<typeof bannerFormSchema>
