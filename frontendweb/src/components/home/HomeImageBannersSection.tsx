import { Link } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { Container } from '../ui/Container';
import type { PromoBanner } from '../../types';
import { cn } from '../../lib/cn';

// Hovering lifts the whole banner 2px and deepens its shadow; the artwork inside grows 2%.
const frameClass =
  'group relative block aspect-[3.57/1] w-full overflow-hidden rounded-xl shadow-md transition duration-300 ease-out hover:-translate-y-0.5 hover:shadow-xl motion-reduce:transition-none motion-reduce:hover:translate-y-0';

function ImageBanner({ banner }: { banner: PromoBanner }) {
  const content = banner.imageUrl ? (
    <img
      src={banner.imageUrl}
      alt={banner.title || 'โปรโมชั่น'}
      loading="lazy"
      className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
    />
  ) : (
    // No image uploaded yet in webadmin: fall back to the admin-set gradient (or a plain one).
    <span className={cn('absolute inset-0 bg-gradient-to-r', banner.gradient || 'from-chrome-deep via-chrome to-ink-light')} aria-hidden="true" />
  );

  return banner.href ? (
    <Link to={banner.href} className={cn(frameClass, 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40')}>
      {content}
    </Link>
  ) : (
    <div className={frameClass}>{content}</div>
  );
}

/** Two equal image banners side by side (one per row on phones), between คอมเซ็ตแนะนำ and สินค้ามาใหม่ —
 * managed in webadmin ("จัดการโฆษณาและแบนเนอร์" → กล่องภาพซ้าย-ขวา). */
export function HomeImageBannersSection() {
  const { imageBannerLeft, imageBannerRight } = useAppSelector((state) => state.home);
  const left = imageBannerLeft[0];
  const right = imageBannerRight[0];

  if (!left && !right) return null;

  return (
    <section aria-label="แบนเนอร์โฆษณา" className="bg-slate-50 pb-10">
      <Container>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {left && <ImageBanner key={left.id} banner={left} />}
          {right && <ImageBanner key={right.id} banner={right} />}
        </div>
      </Container>
    </section>
  );
}
