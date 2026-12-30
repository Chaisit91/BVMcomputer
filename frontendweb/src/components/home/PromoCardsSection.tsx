import { useEffect, useRef, useState, type TouchEvent } from 'react';
import { FiChevronRight } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { Container } from '../ui/Container';
import { SliderArrow } from '../ui/SliderArrow';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { cn } from '../../lib/cn';

/** Time the track takes to slide one card, and how long it rests before the next auto slide. */
const SLIDE_MS = 700;
const REST_MS = 4000;
const SWIPE_PX = 40;

/**
 * Promo banner slider right under the hero banner — admin-managed via "จัดการโฆษณาและแบนเนอร์"
 * (Banner type "promo"). Auto-slides one card every 4 s and bounces back at either end
 * (1-2-3 → 2-3-4 → 3-4-5 → 2-3-4 → 1-2-3 …) — never a jump. Hovering or focusing it pauses;
 * arrows step one card (hidden until hover on a mouse, always shown on touch screens); phones
 * can swipe.
 */
export function PromoCardsSection() {
  const promoBanners = useAppSelector((state) => state.home.promoBanners);
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const isTablet = useMediaQuery('(min-width: 768px)');
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const visible = isDesktop ? 3 : isTablet ? 2 : 1;
  const maxIndex = Math.max(0, promoBanners.length - visible);

  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  // Auto-slide direction: +1 forward, -1 back; flips at either end (ping-pong).
  const direction = useRef<1 | -1>(1);
  const touchStartX = useRef<number | null>(null);

  // A smaller screen shows more positions; keep the index in range without an extra render.
  const current = Math.min(index, maxIndex);

  const goTo = (next: number) => {
    const clamped = Math.max(0, Math.min(maxIndex, next));
    if (clamped === current) return;
    direction.current = clamped > current ? 1 : -1;
    setIndex(clamped);
  };

  // Real side effect: the auto-slide timer. Re-armed after every move (manual or automatic), so a
  // click restarts the 4 s wait and two moves never stack. The wait starts once the slide finishes.
  const paused = hovered || focused || reducedMotion || maxIndex === 0;
  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(() => {
      let step = direction.current;
      if (current + step > maxIndex || current + step < 0) step = step === 1 ? -1 : 1;
      direction.current = step;
      setIndex(current + step);
    }, SLIDE_MS + REST_MS);
    return () => window.clearTimeout(timer);
  }, [current, maxIndex, paused]);

  const onTouchStart = (event: TouchEvent) => {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  };
  const onTouchEnd = (event: TouchEvent) => {
    if (touchStartX.current === null) return;
    const dx = (event.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) >= SWIPE_PX) goTo(current + (dx < 0 ? 1 : -1));
  };

  if (promoBanners.length === 0) return null;

  return (
    <section className="bg-slate-50 pt-4" aria-label="โปรโมชั่น" aria-roledescription="carousel">
      <Container>
        <div
          className="group/slider relative"
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onFocus={() => setFocused(true)}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
          }}
        >
          {/* Viewport: clips the off-screen banners sideways only, so a card's hover lift and shadow
              still show above and below. Card width and step come from --visible and --gap. */}
          <div
            className="touch-pan-y overflow-x-clip [--gap:16px] [--visible:1] md:[--gap:20px] md:[--visible:2] lg:[--gap:24px] lg:[--visible:3]"
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
          >
            <div
              className="flex gap-[var(--gap)] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
              style={{ transform: `translateX(calc(${-current} * (100% + var(--gap)) / var(--visible)))` }}
            >
              {promoBanners.map((banner, cardIndex) => {
                const onScreen = cardIndex >= current && cardIndex < current + visible;
                return (
                  <Link
                    key={banner.id}
                    to={banner.href || '#'}
                    // Off-screen banners can't be tabbed to (focusing them would scroll the clipped track).
                    inert={!onScreen}
                    aria-hidden={!onScreen}
                    className={cn(
                      'group relative flex aspect-[414/241] min-h-[156px] shrink-0 basis-[calc((100%-(var(--visible)-1)*var(--gap))/var(--visible))] items-end overflow-hidden rounded-2xl border border-transparent bg-gradient-to-br px-6 py-5 lg:aspect-auto lg:h-[241px] shadow-[0_1px_2px_rgba(15,23,42,0.05)] transition duration-300 ease-out hover:-translate-y-1 hover:shadow-[0_16px_32px_-12px_rgba(15,23,42,0.35)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-2',
                      banner.gradient,
                    )}
                  >
                    {banner.imageUrl && (
                      <img src={banner.imageUrl} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />

                    <div className="relative flex min-w-0 flex-1 flex-col items-start">
                      {banner.tag && (
                        <span className="rounded-md bg-white/15 px-3 py-1 text-[11px] font-semibold leading-none tracking-wide text-white">
                          {banner.tag}
                        </span>
                      )}
                      <h3 className="mt-2 line-clamp-2 text-lg font-bold leading-snug text-white sm:text-xl lg:text-lg xl:text-xl">
                        {banner.title}
                      </h3>
                      <span className="mt-2.5 inline-flex items-center gap-0.5 text-sm font-medium text-white/85 transition-transform duration-300 ease-out group-hover:translate-x-1">
                        ดูเพิ่มเติม
                        <FiChevronRight size={15} aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>

          {maxIndex > 0 && (
            <>
              {/* 20px past the edge so they never cover card text; phones (narrow side padding) swipe instead.
                  Never greyed out: at an end there is nowhere further to go, so the arrow bounces back one card. */}
              <SliderArrow side="left" label="โปรโมชั่นก่อนหน้า" onClick={() => goTo(current === 0 ? 1 : current - 1)} className="-left-5 max-md:hidden" />
              <SliderArrow side="right" label="โปรโมชั่นถัดไป" onClick={() => goTo(current === maxIndex ? maxIndex - 1 : current + 1)} className="-right-5 max-md:hidden" />
            </>
          )}
        </div>
      </Container>
    </section>
  );
}
