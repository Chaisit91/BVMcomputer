import { FiArrowRight } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { Container } from '../ui/Container';
import { SectionHeader } from '../ui/SectionHeader';
import { TrophySolidIcon } from '../ui/SectionIcons';
import { Skeleton } from '../ui/Skeleton';
import { ProductCard } from './ProductCard';

// Homepage teaser, same size as สินค้ายอดนิยม.
const VISIBLE_COUNT = 6;

/**
 * Homepage "สินค้าขายดี" — GET /products/best-sellers: only products that have really sold,
 * ranked by units ordered, each showing "ขายแล้ว N ชิ้น". Hidden while nothing has sold yet.
 */
export function BestSellersSection() {
  const { bestSellers, status } = useAppSelector((state) => state.home);
  const visible = bestSellers.slice(0, VISIBLE_COUNT);
  if (status === 'succeeded' && visible.length === 0) return null;

  return (
    <section id="best-sellers" aria-labelledby="best-sellers-title" className="bg-slate-50 pb-10">
      <Container>
        <SectionHeader
          icon={TrophySolidIcon}
          title="สินค้าขายดี"
          titleId="best-sellers-title"
          action={
            <Link
              to="/popular"
              className="group/all flex shrink-0 items-center gap-1 text-[13.5px] font-semibold text-[#DC2626]"
            >
              ดูทั้งหมด
              <FiArrowRight aria-hidden="true" className="transition-transform duration-300 group-hover/all:translate-x-1" />
            </Link>
          }
        />
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {status === 'loading' && bestSellers.length === 0
            ? Array.from({ length: VISIBLE_COUNT }).map((_, i) => <Skeleton key={i} className="h-40" />)
            : visible.map((product) => <ProductCard key={product.id} product={product} />)}
        </div>
      </Container>
    </section>
  );
}
