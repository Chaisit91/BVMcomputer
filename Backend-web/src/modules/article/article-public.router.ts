import { Router } from 'express'
import { cached } from '../../lib/responseCache'
import { ipRateLimit } from '../../middleware/ipRateLimit'
import { articleRepository } from './article.repository'

export const articlePublicRouter = Router()

// Shaped to match frontendweb's Article contract (see data/content/articles.ts's
// mock type, which this replaces) — date/views as display-ready values.
function toPublicSummary(article: {
  id: string
  title: string
  slug: string
  excerpt: string
  coverImageUrl: string
  views: number
  publishedAt: Date | null
}) {
  return {
    id: article.id,
    slug: article.slug,
    title: article.title,
    excerpt: article.excerpt,
    imageUrl: article.coverImageUrl || undefined,
    date: article.publishedAt?.toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: '2-digit' }) ?? '',
    views: article.views,
  }
}

articlePublicRouter.get('/', async (req, res) => {
  const articles = await cached(req, 'articles', () => articleRepository.findPublished())
  res.json(articles.map(toPublicSummary))
})

articlePublicRouter.get('/:slug', async (req, res) => {
  const article = await articleRepository.findPublishedBySlug(req.params.slug)
  if (!article) {
    res.status(404).json({ message: 'Not found' })
    return
  }
  res.json({ ...toPublicSummary(article), content: article.content })
})

articlePublicRouter.post('/:slug/view', ipRateLimit(60, 60_000, 'Too many requests'), async (req, res) => {
  await articleRepository.addView(String(req.params.slug))
  res.status(204).send()
})
