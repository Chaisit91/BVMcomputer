import { useAppSelector } from '../../app/hooks';
import { PackageSolidIcon } from '../ui/SectionIcons';
import { Container } from '../ui/Container';
import { SectionHeading } from '../ui/SectionHeading';
import { Skeleton } from '../ui/Skeleton';
import { ProductCard } from './ProductCard';

const VISIBLE_COUNT = 6;

/** Homepage "สินค้ามาใหม่" section — สินค้าล่าสุดจากทุกหมวดหมู่ เรียงตามวันที่เพิ่มเข้าระบบ. */
export function NewArrivalsSection() {
  const { newArrivals, status } = useAppSelector((state) => state.home);
  const visibleProducts = newArrivals.slice(0, VISIBLE_COUNT);

  if (status !== 'loading' && newArrivals.length === 0) return null;

  return (
    <section id="new-arrivals" aria-labelledby="new-arrivals-title" className="bg-slate-50 pb-10">
      <Container>
        <SectionHeading icon={PackageSolidIcon} title="สินค้ามาใหม่" titleId="new-arrivals-title" viewAllTo="/new-arrivals" />
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {status === 'loading' && newArrivals.length === 0
            ? Array.from({ length: VISIBLE_COUNT }).map((_, i) => <Skeleton key={i} className="h-40" />)
            : visibleProducts.map((product) => <ProductCard key={product.id} product={product} />)}
        </div>
      </Container>
    </section>
  );
}
