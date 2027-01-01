import { useState } from 'react';
import { FiArrowRight, FiFileText } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import type { Article } from '../../data/content/articles';

/**
 * Homepage article card: cover, optional category label, 2-line title and excerpt,
 * "อ่านบทความ →". Each card reacts to its own hover only (lift, red border, zoomed cover, red title + link).
 */
export function ArticleHighlightCard({ article }: { article: Article }) {
  const [imageFailed, setImageFailed] = useState(false);
  const showImage = Boolean(article.imageUrl) && !imageFailed;

  return (
    <Link
      to={`/articles/${article.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-xl border border-slate-100 bg-white shadow-sm transition duration-300 ease-out hover:-translate-y-1 hover:border-red-200 hover:shadow-[0_14px_30px_-12px_rgba(15,23,42,0.22)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <div className="relative h-[190px] shrink-0 overflow-hidden bg-slate-100">
        {/* The cover (or its stand-in) zooms inside the fixed frame; the frame itself never changes size. */}
        <div className="h-full w-full transition-transform duration-500 ease-out group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100">
          {showImage ? (
            <img
              src={article.imageUrl}
              alt=""
              loading="lazy"
              onError={() => setImageFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="flex h-full w-full items-center justify-center text-slate-300" aria-hidden="true">
              <FiFileText size={44} />
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        {article.category && <p className="mb-1.5 text-[11px] font-semibold text-brand">{article.category}</p>}
        <h3 className="mb-2 line-clamp-2 min-h-[2lh] text-base font-bold leading-snug text-ink transition-colors duration-300 group-hover:text-brand">
          {article.title}
        </h3>
        <p className="mb-4 line-clamp-2 min-h-[2lh] text-[13px] leading-relaxed text-slate-500">{article.excerpt}</p>
        <span className="mt-auto inline-flex items-center gap-1.5 text-[13px] font-semibold text-ink transition-colors duration-300 group-hover:text-brand">
          อ่านบทความ
          <FiArrowRight size={14} className="transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}
