import { FiArrowRight } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import { ArticleHighlightCard } from '../articles/ArticleHighlightCard';
import { Container } from '../ui/Container';
import { SectionHeader } from '../ui/SectionHeader';
import { ArticleSolidIcon } from '../ui/SectionIcons';
import { Skeleton } from '../ui/Skeleton';
import { useLatestArticles } from '../../hooks/useLatestArticles';

const VISIBLE_COUNT = 3;

/** Homepage "บทความและรีวิว": the 3 newest published articles, right after สินค้ามาใหม่. */
export function HomeArticlesSection() {
  const { articles, status } = useLatestArticles(VISIBLE_COUNT);

  // Nothing published (or the list can't be loaded): leave the section out rather than show an empty grid.
  if (status !== 'loading' && articles.length === 0) return null;

  return (
    <section aria-labelledby="home-articles-title" className="bg-slate-50 pb-10">
      <Container>
        <SectionHeader
          icon={ArticleSolidIcon}
          title="บทความและรีวิว"
          titleId="home-articles-title"
          action={
            <Link
              to="/articles"
              className="group/all flex shrink-0 items-center gap-1 text-[13.5px] font-semibold text-[#DC2626]"
            >
              ดูทั้งหมด
              <FiArrowRight aria-hidden="true" className="transition-transform duration-300 group-hover/all:translate-x-1" />
            </Link>
          }
        />
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {status === 'loading'
            ? Array.from({ length: VISIBLE_COUNT }).map((_, i) => <Skeleton key={i} className="h-[360px] rounded-[18px]" />)
            : articles.map((article) => <ArticleHighlightCard key={article.id} article={article} />)}
        </div>
      </Container>
    </section>
  );
}
