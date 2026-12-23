import type { ComponentType } from 'react';
import { FiArrowRight } from 'react-icons/fi';
import { Link } from 'react-router-dom';

interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  /** id for the <h2>, so the section can point aria-labelledby at it. */
  titleId?: string;
  /** Small icon shown before the title. Without one, the red accent bar is shown instead. */
  icon?: ComponentType<{ className?: string }>;
  /** "ดูทั้งหมด" target on the same page (e.g. "#popular"). */
  viewAllHref?: string;
  /** "ดูทั้งหมด" target as an in-app route (e.g. "/category/pc-sets"). Takes priority over viewAllHref. */
  viewAllTo?: string;
}

const viewAllClass = 'flex shrink-0 items-center gap-1 text-sm font-medium text-brand hover:text-brand-dark';

/** Reusable "title + optional 'view all' link" header used at the top of every homepage section. */
export function SectionHeading({ eyebrow, title, titleId, icon: Icon, viewAllHref, viewAllTo }: SectionHeadingProps) {
  const viewAllContent = (
    <>
      ดูทั้งหมด
      <FiArrowRight aria-hidden="true" />
    </>
  );

  return (
    <div className={`mb-5 flex justify-between gap-4 ${eyebrow ? 'items-end' : 'items-center'}`}>
      <div className="flex items-center gap-3">
        {Icon ? (
          <Icon className="h-6 w-6 shrink-0 text-[#DC2626]" />
        ) : (
          <span className="h-6 w-1.5 rounded-full bg-brand" aria-hidden="true" />
        )}
        <div>
          <h2 id={titleId} className="text-xl font-bold text-[#18181B]">{title}</h2>
          {eyebrow && <p className="text-xs font-medium tracking-wide text-slate-400">{eyebrow}</p>}
        </div>
      </div>
      {viewAllTo ? (
        <Link to={viewAllTo} className={viewAllClass}>
          {viewAllContent}
        </Link>
      ) : (
        viewAllHref && (
          <a href={viewAllHref} className={viewAllClass}>
            {viewAllContent}
          </a>
        )
      )}
    </div>
  );
}
