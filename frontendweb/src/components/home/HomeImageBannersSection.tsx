import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Container } from '../ui/Container';
import { homeImageBanners, type HomeImageBanner } from '../../data/homeImageBanners';
import { cn } from '../../lib/cn';

// Hovering lifts the whole banner 2px and deepens its shadow; the artwork inside grows 2%.
const frameClass =
  'group relative block aspect-[3.57/1] w-full overflow-hidden rounded-xl shadow-md transition duration-300 ease-out hover:-translate-y-0.5 hover:shadow-xl motion-reduce:transition-none motion-reduce:hover:translate-y-0';

function ImageBanner({ banner }: { banner: HomeImageBanner }) {
  const [missing, setMissing] = useState(false);

  const content = missing ? (
    // No artwork file yet: the banner's own gradient with a soft light that brightens on hover.
    <span className={cn('absolute inset-0 bg-gradient-to-r', banner.fallback.gradient)} aria-hidden="true">
      <span
        className={cn(
          'absolute inset-0 opacity-70 transition-[opacity,transform] duration-500 ease-out group-hover:scale-110 group-hover:opacity-100 motion-reduce:transition-none',
          banner.fallback.glow,
        )}
      />
    </span>
  ) : (
    <img
      src={banner.imageUrl}
      alt={banner.alt}
      loading="lazy"
      onError={() => setMissing(true)}
      className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
    />
  );

  return banner.to && !missing ? (
    <Link to={banner.to} className={cn(frameClass, 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40')}>
      {content}
    </Link>
  ) : (
    <div className={frameClass}>{content}</div>
  );
}

/** Two equal image banners side by side (one per row on phones), between คอมเซ็ตแนะนำ and สินค้ามาใหม่. */
export function HomeImageBannersSection() {
  return (
    <section aria-label="แบนเนอร์ช่องทางการสั่งซื้อ" className="bg-slate-50 pb-10">
      <Container>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {homeImageBanners.map((banner) => (
            <ImageBanner key={banner.id} banner={banner} />
          ))}
        </div>
      </Container>
    </section>
  );
}
