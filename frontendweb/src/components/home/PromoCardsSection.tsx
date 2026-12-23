import { useEffect, useRef, useState, type TouchEvent } from 'react';
import { FiChevronRight } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import { Container } from '../ui/Container';
import { SliderArrow } from '../ui/SliderArrow';
import { ChipArt, GpuArt, MonitorUpArt, ToolsArt, TruckArt, type PromoArtComponent } from './promoArt';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { cn } from '../../lib/cn';

interface PromoCard {
  id: string;
  tag: string;
  /** One entry per line, so every card breaks its heading in the same place. */
  heading: [string, string];
  linkLabel: string;
  /** An existing route — no new pages for these cards. */
  to: string;
  art: PromoArtComponent;
  tone: { card: string; tag: string; text: string; link: string; art: string };
}

const promoCards: PromoCard[] = [
  {
    id: 'pc-builder',
    tag: 'PC BUILDER',
    heading: ['จัดสเปคคอม', 'รับส่วนลดเพิ่ม'],
    linkLabel: 'เริ่มจัดสเปคเลย',
    to: '/build',
    art: ChipArt,
    tone: {
      card: 'bg-gradient-to-br from-[#18181B] to-[#27272A] border-transparent',
      tag: 'bg-white/15 text-white',
      text: 'text-white',
      link: 'text-white/85',
      art: 'text-white/25',
    },
  },
  {
    id: 'gpu-deal',
    tag: 'HOT DEAL',
    heading: ['การ์ดจอราคาพิเศษ', 'ลดสูงสุด 20%'],
    linkLabel: 'ช้อปเลย',
    to: '/category/gpu',
    art: GpuArt,
    tone: {
      card: 'bg-gradient-to-br from-[#DC2626] to-[#B91C1C] border-transparent',
      tag: 'bg-white/15 text-white',
      text: 'text-white',
      link: 'text-white/90',
      art: 'text-white/30',
    },
  },
  {
    id: 'installment',
    tag: '0% INSTALLMENT',
    heading: ['ผ่อน 0% นาน 10 ด.', 'ส่งฟรีทั่วประเทศ'],
    linkLabel: 'ดูเงื่อนไข',
    // No installment page exists yet; the help page covers payment and delivery.
    to: '/help',
    art: TruckArt,
    tone: {
      card: 'bg-[#F4F4F5] border-[#E4E4E7]',
      tag: 'bg-[#FEE2E2] text-[#DC2626]',
      text: 'text-[#18181B]',
      link: 'text-[#3F3F46]',
      art: 'text-[#DC2626]/20',
    },
  },
  {
    id: 'pc-upgrade',
    tag: 'PC UPGRADE',
    heading: ['อัปเกรดคอมเครื่องเดิม', 'ให้แรงขึ้นตรงจุด'],
    linkLabel: 'เริ่มวิเคราะห์สเปค',
    to: '/upgrade-pc',
    art: MonitorUpArt,
    tone: {
      card: 'bg-gradient-to-br from-[#18181B] to-[#27272A] border-transparent',
      tag: 'bg-white/15 text-white',
      text: 'text-white',
      link: 'text-white/85',
      art: 'text-white/25',
    },
  },
  {
    id: 'assembly-service',
    tag: 'SERVICE',
    heading: ['บริการประกอบคอม', 'โดยทีมมืออาชีพ'],
    linkLabel: 'ดูบริการ',
    to: '/services',
    art: ToolsArt,
    tone: {
      card: 'bg-gradient-to-br from-[#DC2626] to-[#B91C1C] border-transparent',
      tag: 'bg-white/15 text-white',
      text: 'text-white',
      link: 'text-white/90',
      art: 'text-white/30',
    },
  },
];

/** Time the track takes to slide one card, and how long it rests before the next auto slide. */
const SLIDE_MS = 700;
const REST_MS = 4000;
const SWIPE_PX = 40;

/**
 * Promo banner slider right under the hero banner: 5 banners, 3 on screen on desktop (2 on tablet,
 * 1 on phones). It auto-slides one card every 4 s and bounces back at either end (1-2-3 → 2-3-4 →
 * 3-4-5 → 2-3-4 → 1-2-3 …) — never a jump. Hovering or focusing it pauses; arrows step one card
 * (hidden until hover on a mouse, always shown on touch screens); phones can swipe.
 */
export function PromoCardsSection() {
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const isTablet = useMediaQuery('(min-width: 768px)');
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const visible = isDesktop ? 3 : isTablet ? 2 : 1;
  const maxIndex = Math.max(0, promoCards.length - visible);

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
              {promoCards.map((card, cardIndex) => {
                const ArtIcon = card.art;
                const onScreen = cardIndex >= current && cardIndex < current + visible;
                return (
                  <Link
                    key={card.id}
                    to={card.to}
                    // Off-screen banners can't be tabbed to (focusing them would scroll the clipped track).
                    inert={!onScreen}
                    aria-hidden={!onScreen}
                    className={cn(
                      'group relative flex aspect-[414/241] min-h-[156px] shrink-0 basis-[calc((100%-(var(--visible)-1)*var(--gap))/var(--visible))] items-center gap-4 overflow-hidden rounded-2xl border px-6 py-5 lg:aspect-auto lg:h-[241px] lg:gap-3 lg:px-5 xl:gap-4 xl:px-6 shadow-[0_1px_2px_rgba(15,23,42,0.05)] transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-[0_16px_32px_-12px_rgba(15,23,42,0.35)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]/40 focus-visible:ring-offset-2',
                      card.tone.card,
                    )}
                  >
                    <div className="flex min-w-0 flex-1 flex-col items-start">
                      <span className={cn('rounded-full px-3 py-1 text-[11px] font-semibold leading-none tracking-wide', card.tone.tag)}>
                        {card.tag}
                      </span>
                      <h3 className={cn('mt-2 text-lg font-bold leading-snug sm:text-xl lg:text-lg xl:text-xl', card.tone.text)}>
                        {card.heading[0]}
                        <br />
                        {card.heading[1]}
                      </h3>
                      <span
                        className={cn(
                          'mt-2.5 inline-flex items-center gap-0.5 text-sm font-medium transition-transform duration-300 ease-out group-hover:translate-x-1',
                          card.tone.link,
                        )}
                      >
                        {card.linkLabel}
                        <FiChevronRight size={15} aria-hidden="true" />
                      </span>
                    </div>

                    <ArtIcon
                      className={cn(
                        'h-20 w-20 shrink-0 transition-transform duration-300 ease-out group-hover:-rotate-3 group-hover:scale-110 sm:h-24 sm:w-24 lg:h-[72px] lg:w-[72px] xl:h-24 xl:w-24',
                        card.tone.art,
                      )}
                    />
                  </Link>
                );
              })}
            </div>
          </div>

          {maxIndex > 0 && (
            <>
              {/* 20px past the edge so they never cover card text; phones (narrow side padding) swipe instead. */}
              <SliderArrow side="left" label="โปรโมชั่นก่อนหน้า" disabled={current === 0} onClick={() => goTo(current - 1)} className="-left-5 max-md:hidden" />
              <SliderArrow side="right" label="โปรโมชั่นถัดไป" disabled={current === maxIndex} onClick={() => goTo(current + 1)} className="-right-5 max-md:hidden" />
            </>
          )}
        </div>
      </Container>
    </section>
  );
}
