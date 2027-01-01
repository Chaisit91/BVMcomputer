import { Link } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { Container } from '../ui/Container';
import { cn } from '../../lib/cn';

const frameClass =
  'relative aspect-[6.55/1] min-h-[130px] w-full overflow-hidden rounded-xl shadow-sm lg:aspect-auto lg:h-[210px]';

/**
 * Homepage full-width promo banner between สินค้าขายดี and บทความและรีวิว — managed in webadmin
 * ("จัดการโฆษณาและแบนเนอร์" → แบนเนอร์เต็มความกว้าง).
 */
export function HomeWideBannerSection() {
  const { wideBanner } = useAppSelector((state) => state.home);
  const banner = wideBanner[0];

  if (!banner) return null;

  const frame = banner.imageUrl ? (
    <img src={banner.imageUrl} alt={banner.title || 'โปรโมชั่น'} loading="lazy" className="h-full w-full object-cover" />
  ) : (
    <div className={cn('h-full w-full bg-gradient-to-r', banner.gradient || 'from-chrome-deep via-chrome to-ink-light')}>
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
