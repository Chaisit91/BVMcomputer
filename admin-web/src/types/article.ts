export type ArticleStatus = 'draft' | 'published'

export interface Article {
  id: string
  title: string
  slug: string
  excerpt: string
  content: string
  coverImageUrl: string
  status: ArticleStatus
  views: number
  publishedAt: string | null
  createdAt: string
}
