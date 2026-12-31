import { Link } from 'react-router-dom';
import { FiFileText } from 'react-icons/fi';
import type { Article } from '../../data/content/articles';

/** Plain grid card for the article listing below the featured row — image, title, excerpt. */
export function ArticleCard({ article }: { article: Article }) {
  return (
    <Link
      to={`/articles/${article.slug}`}
      className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-shadow hover:shadow-card"
    >
      <div className="flex aspect-[16/10] items-center justify-center overflow-hidden bg-slate-100">
        {article.imageUrl ? (
          <img src={article.imageUrl} alt={article.title} className="h-full w-full object-cover" />
        ) : (
          <FiFileText size={40} className="text-slate-300" aria-hidden="true" />
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <h3 className="line-clamp-2 text-sm font-bold leading-snug text-ink">{article.title}</h3>
        <p className="line-clamp-2 text-xs text-slate-500">{article.excerpt}</p>
      </div>
    </Link>
  );
}
