import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { Container } from '../ui/Container';
import { WaveDots } from '../ui/WaveDots';
import { cn } from '../../lib/cn';

const AUTO_PLAY_MS = 5000;

/** Top-of-page carousel — admin-managed via "จัดการโฆษณาและแบนเนอร์" (Banner type "hero"). */
export function HeroBanner() {
  const slides = useAppSelector((state) => state.home.heroBanners);
  const [activeIndex, setActiveIndex] = useState(0);

  // Real side effect: auto-advance the carousel every 5s, looping back to the
  // first slide after the last. Restarts the 5s countdown on manual navigation too.
  useEffect(() => {
    if (slides.length < 2) return;
    const timer = setInterval(() => {
      setActiveIndex((current) => (current + 1) % slides.length);
    }, AUTO_PLAY_MS);
    return () => clearInterval(timer);
  }, [activeIndex, slides.length]);

  if (slides.length === 0) return null;
  const current = slides[Math.min(activeIndex, slides.length - 1)];

  return (
    <section className="bg-slate-50 pt-6">
      <Container>
        <h1 className="sr-only">{current.title}</h1>
        <div className="relative overflow-hidden rounded-2xl">
          {slides.map((slide, index) => (
            <Link
              key={slide.id}
              to={slide.href || '#'}
              aria-hidden={index !== activeIndex}
              tabIndex={index === activeIndex ? undefined : -1}
              className={cn(
                // Fixed height, about 22% taller than the original 325px (phone) / 372px (640px and up).
                'block h-[396px] bg-gradient-to-br transition-opacity duration-700 sm:h-[456px]',
                slide.gradient,
                index === activeIndex ? 'relative opacity-100' : 'pointer-events-none absolute inset-0 opacity-0',
              )}
            >
              {slide.imageUrl ? (
                <img src={slide.imageUrl} alt="" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
              ) : (
                <>
                  <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
                  <div className="pointer-events-none absolute -bottom-24 left-1/3 h-72 w-72 rounded-full bg-white/5 blur-3xl" />
                </>
              )}
            </Link>
          ))}

          {/* Slide indicators: red capsule = current slide; hovering swells the dots like a dock. */}
          {slides.length > 1 && (
            <WaveDots
              count={slides.length}
              activeIndex={activeIndex}
              onSelect={setActiveIndex}
              label={(index) => `ไปที่แบนเนอร์ที่ ${index + 1}`}
              className="absolute bottom-4 left-1/2 z-10 -translate-x-1/2"
            />
          )}
        </div>
      </Container>
    </section>
  );
}
