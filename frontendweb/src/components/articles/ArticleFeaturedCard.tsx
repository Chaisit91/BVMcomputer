import { Link } from 'react-router-dom';
import { FiEye, FiFileText } from 'react-icons/fi';
import type { Article } from '../../data/content/articles';

/**
 * Image card with a dark gradient footer (title/date/views) — the 3 highlighted posts above the grid.
 * The image is absolutely positioned so the card's size comes only from its className/grid cell,
 * never from the photo's own pixel size.
 */
export function ArticleFeaturedCard({ article, className = '' }: { article: Article; className?: string }) {
  return (
    <Link
      to={`/articles/${article.slug}`}
      className={`group relative flex overflow-hidden rounded-xl bg-slate-800 ${className}`}
    >
      {article.imageUrl ? (
        <img
          src={article.imageUrl}
          alt={article.title}
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-700">
          <FiFileText size={48} className="text-slate-500" aria-hidden="true" />
        </div>
      )}

      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-4 pt-10">
        <h3 className="line-clamp-2 text-base font-bold leading-snug text-white sm:text-lg">{article.title}</h3>
        <div className="mt-2 flex items-center gap-3 text-xs text-slate-200">
          <span>{article.date}</span>
          <span className="flex items-center gap-1">
            <FiEye size={13} aria-hidden="true" />
            {article.views.toLocaleString()}
          </span>
        </div>
      </div>
    </Link>
  );
}
