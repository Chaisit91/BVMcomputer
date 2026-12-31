import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiBookOpen } from 'react-icons/fi';
import { useRestoredState } from '../../hooks/useRestoredState';
import { getArticles } from '../../api/articleApi';
import { InfoPageLayout } from '../../components/layout/InfoPageLayout';
import { ArticleFeaturedCard } from '../../components/articles/ArticleFeaturedCard';
import { ArticleCard } from '../../components/articles/ArticleCard';
import { ProductPagination } from '../../components/category/ProductPagination';
import { EmptyState } from '../../components/ui/EmptyState';
import type { Article } from '../../data/content/articles';

type LoadStatus = 'loading' | 'error' | 'success';
const FEATURED_COUNT = 3;
const GRID_COUNT = 9;
/** Each page: 3 featured posts on top + 9 cards below. */
const PAGE_SIZE = FEATURED_COUNT + GRID_COUNT;

/** "บทความ" — news, tips and know-how. Every page leads with its own first 3 posts as featured, then a grid of the rest. */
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

  const totalPages = Math.max(1, Math.ceil(articles.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = useMemo(
    () => articles.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [articles, currentPage],
  );
  const featured = pageItems.slice(0, FEATURED_COUNT);
  const pageArticles = pageItems.slice(FEATURED_COUNT);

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
            // Desktop: big post on the left (3/5), two stacked on the right (2/5), whole block 5:2.
            // Tablet: big post full width, the other two side by side. Mobile: one per row.
            <div className="grid grid-cols-1 gap-3 lg:aspect-[5/2] lg:grid-cols-[3fr_2fr] lg:grid-rows-[minmax(0,1fr)]">
              <ArticleFeaturedCard article={featured[0]} className="aspect-[16/9] lg:aspect-auto" />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 lg:grid-rows-[repeat(2,minmax(0,1fr))]">
                {featured.slice(1).map((article) => (
                  <ArticleFeaturedCard key={article.id} article={article} className="aspect-[16/9] lg:aspect-auto" />
                ))}
              </div>
            </div>
          )}

          {pageArticles.length > 0 && (
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {pageArticles.map((article) => (
                <ArticleCard key={article.id} article={article} />
              ))}
            </div>
          )}

          {pageItems.length > 0 && (
            <>
              <ProductPagination
                currentPage={currentPage}
                totalPages={totalPages}
                pageSize={PAGE_SIZE}
                totalItems={articles.length}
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
