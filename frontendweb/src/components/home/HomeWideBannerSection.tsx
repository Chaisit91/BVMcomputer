import { Link } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { Container } from '../ui/Container';
import { cn } from '../../lib/cn';

const frameClass =
  'relative aspect-[6.55/1] min-h-[130px] w-full overflow-hidden rounded-[10px] shadow-sm lg:aspect-auto lg:h-[210px]';

/**
 * Homepage full-width promo banner between สินค้าขายดี and บทความและรีวิว — managed in webadmin
 * ("จัดการโฆษณาและแบนเนอร์" → แบนเนอร์เต็มความกว้าง).
 */
export function HomeWideBannerSection() {
  const { wideBanner } = useAppSelector((state) => state.home);
  const banner = wideBanner[0];

  if (!banner) return null;

  const frame = banner.imageUrl ? (
    <img src={banner.imageUrl} alt={banner.title} loading="lazy" className="h-full w-full object-cover" />
  ) : (
    <div className={cn('h-full w-full bg-gradient-to-r', banner.gradient || 'from-[#18181B] via-[#7F1D1D] to-[#DC2626]')}>
      <span className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_82%_20%,rgba(249,115,22,0.35),transparent_55%)]" />
      <span className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_45%_110%,rgba(220,38,38,0.35),transparent_60%)]" />
      <span className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.06),transparent_45%)]" />
    </div>
  );

  return (
    <section aria-label="แบนเนอร์โฆษณา" className="bg-slate-50 pb-10">
      <Container>
        {banner.href ? (
          <Link to={banner.href} className={frameClass}>
            {frame}
          </Link>
        ) : (
          <div className={frameClass}>{frame}</div>
        )}
      </Container>
    </section>
  );
}
