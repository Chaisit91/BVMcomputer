import { useEffect, useRef, useState, type TouchEvent } from 'react';
import { FiChevronRight } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import { WaveDots } from '../ui/WaveDots';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { cn } from '../../lib/cn';
import type { MiniPromoSlide } from '../../data/miniPromoSlides';

interface MiniPromoSliderProps {
  slides: MiniPromoSlide[];
  /** Accessible name of this slider, e.g. "โปรโมชั่นชิ้นส่วนคอม". */
  label: string;
  /** Time each campaign stays on screen before the next one fades in. */
  intervalMs: number;
}

const SWIPE_PX = 40;

/**
 * One promo box that crossfades between campaigns. Every slide stays mounted as a stacked layer and
 * only its opacity changes, so nothing flashes. The old slide's text fades out quickly and the new
 * text fades in a beat later, so the two never overlap. Auto-advances every `intervalMs` and loops;
 * hovering or focusing this box pauses only this box. Arrows (on hover), dots and swipe change slides,
 * and every manual change restarts this box's timer.
 */
export function MiniPromoSlider({ slides, label, intervalMs }: MiniPromoSliderProps) {
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const touchStartX = useRef<number | null>(null);
  const count = slides.length;

  const goTo = (next: number) => setIndex(((next % count) + count) % count);

  // Real side effect: this box's own auto-advance timer. Re-armed after every change (auto or manual),
  // so a click restarts the wait and two changes never stack. Cleared on unmount.
  const paused = hovered || focused || reducedMotion || count < 2;
  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(() => setIndex((current) => (current + 1) % count), intervalMs);
    return () => window.clearTimeout(timer);
  }, [index, paused, intervalMs, count]);

  const onTouchStart = (event: TouchEvent) => {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  };
  const onTouchEnd = (event: TouchEvent) => {
    if (touchStartX.current === null) return;
    const dx = (event.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) >= SWIPE_PX) goTo(index + (dx < 0 ? 1 : -1));
  };

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      className="relative"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
      }}
    >
      <div
        className="relative h-[224px] w-full touch-pan-y overflow-hidden rounded-[18px] bg-zinc-900 shadow-md md:h-[240px] lg:h-auto lg:aspect-[636.48/371.28] xl:aspect-auto xl:h-[365px]"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        {slides.map((slide, slideIndex) => {
          const active = slideIndex === index;
          const Art = slide.art;
          return (
            <Link
              key={slide.id}
              to={slide.to}
              inert={!active}
              aria-hidden={!active}
              className={cn(
                'absolute inset-0 flex items-center overflow-hidden bg-gradient-to-br pb-11 transition-opacity duration-[600ms] ease-out motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/70',
                slide.gradient,
                active ? 'z-10 opacity-100' : 'z-0 opacity-0',
              )}
            >
              {slide.image ? (
                <img src={slide.image} alt="" className="absolute inset-0 h-full w-full object-cover" />
              ) : (
                <>
                  <span className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-white/10 blur-3xl" aria-hidden="true" />
                  <Art className="pointer-events-none absolute right-6 top-1/2 h-20 w-20 -translate-y-1/2 text-white/20 lg:right-12 lg:h-32 lg:w-32 xl:right-14 xl:h-40 xl:w-40" />
                </>
              )}

              {/* Text: leaves quickly, arrives after a short delay, so old and new copy never overlap. The
                  link keeps its bottom 44px free (pb-11) for the dots, so text never runs into them. */}
              <div
                className={cn(
                  'relative max-w-[68%] px-8 transition-opacity ease-out motion-reduce:transition-none lg:max-w-[60%] lg:px-10 xl:max-w-[70%] xl:px-12',
                  active ? 'opacity-100 delay-[250ms] duration-300' : 'opacity-0 duration-150',
                )}
              >
                <span className="inline-block rounded-full bg-[#DC2626] px-3 py-1 text-[11px] font-semibold leading-none tracking-wide text-white xl:px-3.5 xl:py-1.5 xl:text-xs">
                  {slide.badge}
                </span>
                <h3 className="mt-2.5 text-xl font-bold leading-snug text-white lg:text-2xl xl:mt-3.5 xl:text-3xl">
                  {/* Each part between '|' stays whole; a line can only break between parts. */}
                  {slide.title.split('|').map((part, i) => (
                    <span key={i} className="inline-block">
                      {part}
                    </span>
                  ))}
                </h3>
                <p className="mt-1 line-clamp-1 text-sm text-white/75 xl:mt-2 xl:line-clamp-2 xl:text-base">{slide.subtitle}</p>
                <span className="mt-3 inline-flex items-center gap-0.5 text-sm font-semibold text-white xl:mt-5 xl:text-base">
                  {slide.linkLabel}
                  <FiChevronRight size={15} aria-hidden="true" />
                </span>
              </div>
            </Link>
          );
        })}

        {/* Same dots, size and position as the hero banner (dot bottom ~30px above the edge). */}
        <WaveDots
          count={count}
          activeIndex={index}
          onSelect={goTo}
          label={(i) => `${label} แคมเปญที่ ${i + 1}`}
          className="absolute bottom-4 left-1/2 z-20 -translate-x-1/2"
        />
      </div>
    </div>
  );
}
