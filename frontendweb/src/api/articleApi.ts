import { ApiError } from './apiError';
import { apiGet, apiPost, withMockFallback } from './request';
import { articles as mockArticles, getMockArticleDetail } from '../data/content/articles';
import type { Article, ArticleDetail } from '../data/content/articles';

export function getArticles(): Promise<Article[]> {
  return withMockFallback('GET /articles', () => apiGet<Article[]>('/articles'), () => mockArticles);
}

/** One article by slug, or null when it doesn't exist (404) or isn't published yet. */
export async function getArticleDetail(slug: string): Promise<ArticleDetail | null> {
  try {
    return await withMockFallback(
      `GET /articles/${slug}`,
      () => apiGet<ArticleDetail>(`/articles/${encodeURIComponent(slug)}`),
      () => getMockArticleDetail(slug) ?? null,
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

/** Counts one view per article per browser session, so a refresh doesn't inflate the number. */
export function recordArticleView(slug: string): void {
  const key = `bvm.viewed.${slug}`;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
  } catch {
    // Storage blocked: still count the visit.
  }
  void withMockFallback(`POST /articles/${slug}/view`, () => apiPost<void>(`/articles/${encodeURIComponent(slug)}/view`), () => undefined).catch(() => {});
}
