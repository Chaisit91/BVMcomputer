import type { ComponentType, ReactNode } from 'react';
import { FiArrowRight } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/cn';

interface SectionHeaderProps {
  /** Plain text, or rich text for a styled title (e.g. Special deals' gradient word). */
  title: ReactNode;
  /** id for the <h2>, so the section can point aria-labelledby at it. */
  titleId?: string;
  /** 24×24-viewBox SVG icon; drawn at 22px inside a 24px slot, brand red by default. */
  icon: ComponentType<{ className?: string }>;
  /** Extra classes for the icon itself (e.g. an animation). Not for resizing it. */
  iconClassName?: string;
  /** Small label right after the title, e.g. "HOT". */
  badge?: string;
  /** Right side: a "ดูทั้งหมด" link to this in-app route… */
  viewAllTo?: string;
  /** …or any custom content. Takes priority over viewAllTo. */
  action?: ReactNode;
}

/**
 * The one header used by every homepage section: icon slot + title on the left, an optional action on
 * the right. Sizes, spacing and type live here only, so every section lines up the same way.
 */
export function SectionHeader({ title, titleId, icon: Icon, iconClassName, badge, viewAllTo, action }: SectionHeaderProps) {
  const right =
    action ??
    (viewAllTo && (
      <Link to={viewAllTo} className="flex shrink-0 items-center gap-1 text-sm font-semibold text-brand hover:text-brand-dark">
        ดูทั้งหมด
        <FiArrowRight aria-hidden="true" />
      </Link>
    ));

  return (
    <div className="section-rule mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
      <div className="m-0 inline-flex min-w-0 items-center gap-3 p-0">
        {/* Each icon carries its own optical offset inside its SVG (see SectionIcons), so the slot itself is never shifted. */}
        <span className="flex h-6 w-6 shrink-0 items-center justify-center text-brand">
          <Icon className={cn('block h-[22px] w-[22px] shrink-0 overflow-visible', iconClassName)} />
        </span>
        <div className="flex min-w-0 items-center">
          <h2 id={titleId} className="m-0 flex min-w-0 items-center p-0 text-[18px] font-bold leading-[1.2] tracking-tight text-ink sm:text-[20px]">
            {/* One inline box, so a rich title keeps the spaces between its words inside the flex h2. */}
            <span className="min-w-0">{title}</span>
          </h2>
          {badge && (
            <span className="ml-2 inline-flex shrink-0 -translate-y-[1.5px] items-center justify-center rounded-md bg-brand px-2 py-1 text-[10px] font-bold leading-none text-white">
              {badge}
            </span>
          )}
        </div>
      </div>
      {right}
    </div>
  );
}
