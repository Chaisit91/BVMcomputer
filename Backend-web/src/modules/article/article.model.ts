import { z } from 'zod'
import { prisma } from '../../lib/prisma'
import { ValidationError } from '../../lib/errors'
import type { Article as ArticleRecord } from '../../../generated/prisma'

export const Article = prisma.article
export type { ArticleRecord }

// Thai titles have no ASCII to slugify, so the slug is just this suffix unless
// the title happens to carry some — either way Date.now() keeps it unique
// without a find-and-retry loop (same approach as product.model.ts's generateSku).
export function generateSlug(title: string): string {
  const asciiPart = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  const suffix = Date.now().toString(36)
  return asciiPart ? `${asciiPart}-${suffix}` : `article-${suffix}`
}

const articleInputSchema = z.object({
  title: z.string().trim().min(1, 'title is required'),
  excerpt: z.string().trim().min(1, 'excerpt is required'),
  content: z.string().optional(),
  status: z.enum(['draft', 'published']).optional(),
})

export function assertValidArticleInput(data: Record<string, unknown>) {
  const result = articleInputSchema.partial({ title: true, excerpt: true }).safeParse(data)
  if (!result.success) {
    throw new ValidationError(result.error.issues.map((issue) => issue.message).join('; '))
  }
}
