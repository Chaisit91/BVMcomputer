import { FiArrowRight } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import { upgradeGuides, type UpgradeGuide } from '../../data/upgrade/upgradeGuides';
import { cn } from '../../lib/cn';

export function GuideCard({ guide }: { guide: UpgradeGuide }) {
  return (
    <Link
      to={`/guides/upgrade/${guide.id}`}
      className="group relative block aspect-[2.1/1] overflow-hidden rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
    >
      <div className={cn('relative h-full w-full bg-gradient-to-br transition-transform duration-300 group-hover:scale-105', guide.gradient)}>
        <guide.icon size={96} className="absolute -bottom-4 -right-4 text-white/10" aria-hidden="true" />
      </div>
      <span className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-chrome-deep/85 via-chrome-deep/30 to-transparent" aria-hidden="true" />
      <h3 className="absolute bottom-4 left-4 right-14 line-clamp-2 whitespace-pre-line text-[19px] font-bold leading-[1.3] text-white">{guide.title}</h3>
      <span className="absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-white text-ink shadow-md transition-transform duration-300 group-hover:scale-110">
        <FiArrowRight size={16} aria-hidden="true" />
      </span>
    </Link>
  );
}

/** Bottom "further reading" row of the upgrade page — each card opens its guide (data/upgrade/upgradeGuides.ts). */
export function UpgradeArticles() {
  return (
    <div className="mt-6">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="h-6 w-1.5 rounded-none bg-brand" aria-hidden="true" />
          <h2 className="text-lg font-semibold text-ink sm:text-xl">บทความแนะนำสำหรับการอัปเกรด</h2>
        </div>
        <Link to="/articles" className="flex shrink-0 items-center gap-1 text-sm font-medium text-brand hover:text-brand-dark">
          ดูทั้งหมด →
        </Link>
      </div>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {upgradeGuides.map((guide) => (
          <GuideCard key={guide.id} guide={guide} />
        ))}
      </div>
    </div>
  );
}
