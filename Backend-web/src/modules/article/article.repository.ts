import { Article, assertValidArticleInput, generateSlug } from './article.model'

export const articleRepository = {
  findMany: () => Article.findMany({ orderBy: { createdAt: 'desc' } }),
  findById: (id: string) => Article.findUnique({ where: { id } }),

  // Public storefront read: published only, newest first.
  findPublished: () => Article.findMany({ where: { status: 'published' }, orderBy: { publishedAt: 'desc' } }),

  // Public storefront read: one article by slug, and a view-count bump — not
  // meant to be precise under concurrent hits, just a rough popularity signal.
  findPublishedBySlug: async (slug: string) => {
    const article = await Article.findFirst({ where: { slug, status: 'published' } })
    if (!article) return null
    return Article.update({ where: { id: article.id }, data: { views: { increment: 1 } } })
  },

  create: (data: any) => {
    assertValidArticleInput(data)
    const { title, status = 'draft', ...rest } = data
    return Article.create({
      data: {
        ...rest,
        title,
        status,
        slug: generateSlug(title),
        publishedAt: status === 'published' ? new Date() : null,
      },
    })
  },

  update: async (id: string, data: any) => {
    assertValidArticleInput(data)
    const current = await Article.findUniqueOrThrow({ where: { id } })
    // First time it goes live, stamp publishedAt now — later edits (including
    // toggling back to draft and republishing) keep the original publish date.
    const publishedAt = data.status === 'published' && !current.publishedAt ? new Date() : undefined
    return Article.update({ where: { id }, data: { ...data, ...(publishedAt ? { publishedAt } : {}) } })
  },

  remove: (id: string) => Article.delete({ where: { id } }),

  setImage: (id: string, url: string) => Article.update({ where: { id }, data: { coverImageUrl: url } }),
  clearImage: (id: string) => Article.update({ where: { id }, data: { coverImageUrl: '' } }),
}
