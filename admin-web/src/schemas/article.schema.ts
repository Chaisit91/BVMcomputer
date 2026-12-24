import { z } from 'zod'

export const articleFormSchema = z.object({
  title: z.string().min(1, 'กรุณากรอกชื่อบทความ'),
  excerpt: z.string().min(1, 'กรุณากรอกคำโปรยย่อ'),
  content: z.string(),
  status: z.enum(['draft', 'published']),
})

export type ArticleFormValues = z.infer<typeof articleFormSchema>
