import { useEffect, useState } from 'react';
import { getArticles } from '../api/articleApi';
import type { Article } from '../data/content/articles';

type LoadStatus = 'loading' | 'error' | 'success';

/** The newest `limit` published articles (the API already returns them newest first). */
export function useLatestArticles(limit: number) {
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [articles, setArticles] = useState<Article[]>([]);

  // Real side effect: fetch once on mount; ignore a late answer after unmount.
  useEffect(() => {
    let cancelled = false;
    getArticles()
      .then((result) => {
        if (cancelled) return;
        setArticles(result.slice(0, limit));
        setStatus('success');
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [limit]);

  return { articles, status };
}
