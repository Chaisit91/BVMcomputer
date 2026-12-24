import { Container } from '../ui/Container';
import { serviceBadges } from '../../data/serviceBadges';
import { cn } from '../../lib/cn';

interface ServiceBadgesProps {
  /** Section background — defaults to the usual light-gray; the homepage overrides it to white. */
  bgClassName?: string;
}

/**
 * Four "status dot pulse" service cards. Each card is its own `group`, so hovering one only changes that card:
 * it lifts and gets a red border/shadow, its icon turns red and tilts, and its corner dot turns red
 * with a pulsing ring. Hover styles apply only on devices that really hover (`@media (hover:hover)`) so a tap on a
 * touch screen doesn't leave a card stuck in its hover state; motion is dropped for `prefers-reduced-motion`.
 */
export function ServiceBadges({ bgClassName = 'bg-slate-50' }: ServiceBadgesProps) {
  return (
    <section className={cn(bgClassName, 'py-10')}>
      <Container>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {serviceBadges.map((badge) => (
            <div
              key={badge.id}
              className="group relative flex h-full min-h-[94px] items-center gap-4 rounded-[14px] border border-[#F1F5F9] bg-white px-6 py-5 transition-all duration-300 ease-out motion-reduce:transition-colors [@media(hover:hover)]:hover:-translate-y-1 [@media(hover:hover)]:hover:border-[#FEE2E2] [@media(hover:hover)]:hover:shadow-lg motion-reduce:[@media(hover:hover)]:hover:translate-y-0"
            >
              <span className="absolute right-3.5 top-3.5 flex h-1.5 w-1.5" aria-hidden="true">
                <span className="absolute inset-0 rounded-full bg-[#DC2626] opacity-0 [@media(hover:hover)]:group-hover:animate-[status-ripple_1.6s_ease-out_infinite] motion-reduce:[@media(hover:hover)]:group-hover:animate-none" />
                <span className="relative h-1.5 w-1.5 rounded-full bg-zinc-300 transition-colors duration-300 [@media(hover:hover)]:group-hover:bg-[#DC2626]" />
              </span>
              <badge.icon
                className="block h-[38px] w-[38px] shrink-0 text-zinc-600 transition-[color,transform] duration-300 ease-out [@media(hover:hover)]:group-hover:-rotate-6 [@media(hover:hover)]:group-hover:scale-110 [@media(hover:hover)]:group-hover:text-[#DC2626] motion-reduce:[@media(hover:hover)]:group-hover:transform-none"
                aria-hidden="true"
              />
              <div className="flex min-w-0 flex-col gap-[3px]">
                <p className="truncate text-[16px] font-semibold leading-tight text-[#18181B]">{badge.title}</p>
                <p className="truncate text-[13px] font-normal leading-tight text-[#71717A]">{badge.subtitle}</p>
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
