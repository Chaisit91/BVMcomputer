import { useAppSelector } from '../../app/hooks';
import { TowerCaseSolidIcon } from '../ui/SectionIcons';
import { Container } from '../ui/Container';
import { SectionHeading } from '../ui/SectionHeading';
import { Skeleton } from '../ui/Skeleton';
import { ProductCard } from './ProductCard';

const VISIBLE_COUNT = 6;

/** Homepage "คอมเซ็ตแนะนำ" section — คอมตั้งโต๊ะและคอมเซตโปรโมชั่นจากแคตตาล็อกจริง. */
export function RecommendedPcSetsSection() {
  const { recommendedPcSets, status } = useAppSelector((state) => state.home);
  const visibleProducts = recommendedPcSets.slice(0, VISIBLE_COUNT);

  if (status !== 'loading' && recommendedPcSets.length === 0) return null;

  return (
    <section id="recommended-pc-sets" aria-labelledby="recommended-pc-sets-title" className="bg-slate-50 pb-10">
      <Container>
        <SectionHeading
          icon={TowerCaseSolidIcon}
          title="คอมเซ็ตแนะนำ"
          titleId="recommended-pc-sets-title"
          viewAllTo="/category/pc-sets"
        />
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {status === 'loading' && recommendedPcSets.length === 0
            ? Array.from({ length: VISIBLE_COUNT }).map((_, i) => <Skeleton key={i} className="h-40" />)
            : visibleProducts.map((product) => <ProductCard key={product.id} product={product} />)}
        </div>
      </Container>
    </section>
  );
}
