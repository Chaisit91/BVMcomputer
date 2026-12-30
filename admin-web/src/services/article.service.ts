import { api, nullIfNotFound } from '../lib/api'
import type { ArticleFormValues } from '../schemas/article.schema'
import type { Article } from '../types/article'

function mapArticleFromApi(raw: any): Article {
  return {
    id: raw.id,
    title: raw.title,
    slug: raw.slug,
    excerpt: raw.excerpt,
    content: raw.content,
    coverImageUrl: raw.coverImageUrl,
    status: raw.status,
    views: raw.views,
    publishedAt: raw.publishedAt,
    createdAt: raw.createdAt,
  }
}

export function getArticles(): Promise<Article[]> {
  return api.get('/articles').then((res) => res.data.map(mapArticleFromApi))
}

export function getArticleDetail(id: string): Promise<Article | null> {
  return api
    .get(`/articles/${id}`)
    .then((res) => mapArticleFromApi(res.data))
    .catch(nullIfNotFound)
}

export function createArticle(data: ArticleFormValues): Promise<{ id: string }> {
  return api.post('/articles', data).then((res) => ({ id: res.data.id }))
}

export function saveArticle(id: string, data: ArticleFormValues): Promise<void> {
  return api.put(`/articles/${id}`, data).then(() => undefined)
}

export function deleteArticle(id: string): Promise<void> {
  return api.delete(`/articles/${id}`).then(() => undefined)
}

export function uploadArticleImage(id: string, file: File): Promise<void> {
  const form = new FormData()
  form.append('file', file)
  return api.post(`/articles/${id}/image`, form).then(() => undefined)
}

export function deleteArticleImage(id: string): Promise<void> {
  return api.delete(`/articles/${id}/image`).then(() => undefined)
}
