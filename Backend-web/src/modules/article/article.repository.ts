import { pick } from '../../lib/pick'
import { Article, assertValidArticleInput, generateSlug } from './article.model'

// Views, publish date, slug and cover picture are the server's to set.
const ARTICLE_FIELDS = ['title', 'excerpt', 'content', 'status']

export const articleRepository = {
  // Admin list: drafts (no publish date yet) first, then by publish date newest first —
  // the same date the table shows and the same order as the storefront. Ties fall back to creation time.
  findMany: () =>
    Article.findMany({ orderBy: [{ publishedAt: { sort: 'desc', nulls: 'first' } }, { createdAt: 'desc' }] }),
  findById: (id: string) => Article.findUnique({ where: { id } }),

  // Public storefront read: published only, newest first.
  // Without the bodies: a list only shows the cards, and anyone can ask for it.
  findPublished: () =>
    Article.findMany({
      where: { status: 'published' },
      orderBy: { publishedAt: 'desc' },
      take: 100,
      select: { id: true, title: true, slug: true, excerpt: true, coverImageUrl: true, views: true, publishedAt: true },
    }),

  findPublishedBySlug: (slug: string) => Article.findFirst({ where: { slug, status: 'published' } }),

  // Separate from the read so refetches don't count — the storefront calls it once per visit.
  addView: (slug: string) => Article.updateMany({ where: { slug, status: 'published' }, data: { views: { increment: 1 } } }),

  create: (data: any) => {
    assertValidArticleInput(data)
    const { title, status = 'draft', ...rest } = pick(data, ARTICLE_FIELDS)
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
    return Article.update({ where: { id }, data: { ...pick(data, ARTICLE_FIELDS), ...(publishedAt ? { publishedAt } : {}) } })
  },

  remove: (id: string) => Article.delete({ where: { id } }),

  setImage: (id: string, url: string) => Article.update({ where: { id }, data: { coverImageUrl: url } }),
  clearImage: (id: string) => Article.update({ where: { id }, data: { coverImageUrl: '' } }),
}
