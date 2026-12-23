import { useEffect, useState } from 'react';
import { Container } from '../ui/Container';
import { WaveDots } from '../ui/WaveDots';
import { cn } from '../../lib/cn';

interface HeroSlide {
  id: string;
  /** Not drawn on the banner — read out by screen readers as the slide's name. */
  title: string;
  // TODO(design): swap this gradient for the real product photo per slide once the image files are added.
  gradient: string;
}

const slides: HeroSlide[] = [
  {
    id: 'slide-1',
    title: 'คอมแรง เล่นลื่น ไม่มีสะดุด',
    gradient: 'from-violet-950 via-purple-900 to-fuchsia-900',
  },
  {
    id: 'slide-2',
    title: 'จัดสเปกคอม ตามใจคุณ',
    gradient: 'from-ink via-sky-950 to-cyan-900',
  },
  {
    id: 'slide-3',
    title: 'ดีลพิเศษ ลดสูงสุด 40%',
    gradient: 'from-brand-dark via-rose-900 to-orange-900',
  },
  {
    id: 'slide-4',
    title: 'บริการประกอบคอม โดยทีมมืออาชีพ',
    gradient: 'from-emerald-950 via-teal-900 to-ink',
  },
  {
    id: 'slide-5',
    title: 'ผ่อน 0% สูงสุด 10 เดือน',
    gradient: 'from-amber-950 via-amber-800 to-yellow-700',
  },
  {
    id: 'slide-6',
    title: 'สินค้าใหม่ประจำเดือน',
    gradient: 'from-blue-950 via-indigo-900 to-blue-700',
  },
  {
    id: 'slide-7',
    title: 'ส่งฟรีทั่วไทย เมื่อซื้อครบ 5,000 บาท',
    gradient: 'from-zinc-950 via-slate-800 to-zinc-600',
  },
];

const AUTO_PLAY_MS = 5000;

export function HeroBanner() {
  const [activeIndex, setActiveIndex] = useState(0);

  // Real side effect: auto-advance the carousel every 5s, looping back to the
  // first slide after the last. Restarts the 5s countdown on manual navigation too.
  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIndex((current) => (current + 1) % slides.length);
    }, AUTO_PLAY_MS);
    return () => clearInterval(timer);
  }, [activeIndex]);

  return (
    <section className="bg-slate-50 pt-6">
      <Container>
        <h1 className="sr-only">{slides[activeIndex].title}</h1>
        <div className="relative overflow-hidden rounded-2xl">
          {slides.map((slide, index) => (
            <div
              key={slide.id}
              aria-hidden={index !== activeIndex}
              className={cn(
                // Fixed height, about 22% taller than the original 325px (phone) / 372px (640px and up).
                'h-[396px] bg-gradient-to-br transition-opacity duration-700 sm:h-[456px]',
                slide.gradient,
                index === activeIndex ? 'relative opacity-100' : 'pointer-events-none absolute inset-0 opacity-0',
              )}
            >
              <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-24 left-1/3 h-72 w-72 rounded-full bg-white/5 blur-3xl" />
            </div>
          ))}

          {/* Slide indicators: red capsule = current slide; hovering swells the dots like a dock. */}
          <WaveDots
            count={slides.length}
            activeIndex={activeIndex}
            onSelect={setActiveIndex}
            label={(index) => `ไปที่แบนเนอร์ที่ ${index + 1}`}
            className="absolute bottom-4 left-1/2 z-10 -translate-x-1/2"
          />
        </div>
      </Container>
    </section>
  );
}
