import { Link } from 'react-router-dom';
import type { CategoryIcon } from './homeCategoryIcons';

export interface CategoryFeatureItem {
  id: string;
  title: string;
  /** Real category route, e.g. "/category/cpu". */
  to: string;
  icon: CategoryIcon;
}

/**
 * One homepage category card: icon + Thai name in a row, the whole card is the link. On hover the
 * card lifts a little, its border and shadow warm up, and the icon and name turn red. The lift is a
 * transform, so neighbouring cards never move.
 */
export function CategoryFeatureCard({ item }: { item: CategoryFeatureItem }) {
  const Icon = item.icon;
  return (
    <Link
      to={item.to}
      className="group flex h-[62px] w-[calc((100%-16px)/2)] shrink-0 items-center gap-3 rounded-xl border border-[#F1F5F9] bg-white px-3.5 sm:w-[190px] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-[#FECACA] hover:shadow-[0_10px_24px_-8px_rgba(220,38,38,0.22)] focus-visible:border-[#FECACA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]/25 sm:px-4"
    >
      <Icon className="h-[27px] w-[27px] shrink-0 text-[#3F3F46] transition-all duration-200 ease-out group-hover:scale-105 group-hover:text-[#DC2626] group-focus-visible:text-[#DC2626]" />
      <span className="min-w-0 text-sm font-semibold leading-tight text-[#27272A] transition-colors duration-200 ease-out group-hover:text-[#DC2626] group-focus-visible:text-[#DC2626] sm:text-[15px]">
        {item.title}
      </span>
    </Link>
  );
}
