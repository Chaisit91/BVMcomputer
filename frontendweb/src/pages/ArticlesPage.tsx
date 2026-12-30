import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiBookOpen } from 'react-icons/fi';
import { useRestoredState } from '../hooks/useRestoredState';
import { getArticles } from '../api/articleApi';
import { InfoPageLayout } from '../components/layout/InfoPageLayout';
import { ArticleFeaturedCard } from '../components/articles/ArticleFeaturedCard';
import { ArticleCard } from '../components/articles/ArticleCard';
import { ProductPagination } from '../components/category/ProductPagination';
import { EmptyState } from '../components/ui/EmptyState';
import type { Article } from '../data/articles';

type LoadStatus = 'loading' | 'error' | 'success';
const PAGE_SIZE = 9;

/** "บทความ" — news, tips and know-how: 3 featured posts, then the rest paginated below. */
export function ArticlesPage() {
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [articles, setArticles] = useState<Article[]>([]);
  const [page, setPage] = useRestoredState('page', 1);

  useEffect(() => {
    let cancelled = false;
    getArticles()
      .then((result) => {
        if (cancelled) return;
        setArticles(result);
        setStatus('success');
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const featured = articles.slice(0, 3);
  const rest = articles.slice(3);
  const totalPages = Math.max(1, Math.ceil(rest.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageArticles = useMemo(
    () => rest.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [rest, currentPage],
  );

  return (
    <InfoPageLayout
      title="บทความ"
      icon={FiBookOpen}
      description="แหล่งรวมความรู้ ข่าวสาร และเทคนิคเกี่ยวกับคอมพิวเตอร์"
    >
      {status === 'loading' && <p className="py-16 text-center text-sm text-slate-400">กำลังโหลดบทความ...</p>}

      {status === 'error' && (
        <p className="py-16 text-center text-sm text-rose-500">โหลดบทความไม่สำเร็จ กรุณาลองใหม่อีกครั้ง</p>
      )}

      {status === 'success' && articles.length === 0 && (
        <EmptyState
          icon={FiBookOpen}
          title="ยังไม่มีบทความในขณะนี้"
          description="บทความ ข่าวสาร และเทคนิคเกี่ยวกับคอมพิวเตอร์จะแสดงที่นี่เร็ว ๆ นี้"
          action={
            <Link
              to="/"
              className="inline-flex h-11 items-center rounded-md bg-brand px-6 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
            >
              กลับหน้าแรก
            </Link>
          }
        />
      )}

      {status === 'success' && articles.length > 0 && (
        <>
          {featured.length > 0 && (
            <div className="grid grid-cols-1 gap-3 sm:aspect-[21/9] sm:grid-cols-2 sm:grid-rows-2">
              <ArticleFeaturedCard article={featured[0]} className="aspect-[4/3] sm:row-span-2 sm:aspect-auto" />
              <div className="grid grid-cols-1 gap-3 sm:row-span-2 sm:grid-rows-2">
                {featured.slice(1).map((article) => (
                  <ArticleFeaturedCard key={article.id} article={article} className="aspect-[16/9] sm:aspect-auto" />
                ))}
              </div>
            </div>
          )}

          {rest.length > 0 && (
            <>
              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {pageArticles.map((article) => (
                  <ArticleCard key={article.id} article={article} />
                ))}
              </div>

              <ProductPagination
                currentPage={currentPage}
                totalPages={totalPages}
                pageSize={PAGE_SIZE}
                totalItems={rest.length}
                onPageChange={setPage}
                variant="outline"
              />
            </>
          )}
        </>
      )}
    </InfoPageLayout>
  );
}
