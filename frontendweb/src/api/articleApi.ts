import { ApiError } from './apiError';
import { apiGet, withMockFallback } from './request';
import { articles as mockArticles, getMockArticleDetail } from '../data/articles';
import type { Article, ArticleDetail } from '../data/articles';

export function getArticles(): Promise<Article[]> {
  return withMockFallback('GET /articles', () => apiGet<Article[]>('/articles'), () => mockArticles);
}

/** One article by slug, or null when it doesn't exist (404) or isn't published yet. */
export async function getArticleDetail(slug: string): Promise<ArticleDetail | null> {
  try {
    return await withMockFallback(
      `GET /articles/${slug}`,
      () => apiGet<ArticleDetail>(`/articles/${slug}`),
      () => getMockArticleDetail(slug) ?? null,
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}
