import { useEffect, useState } from 'react';
import { FlameSolidIcon } from '../../components/ui/SectionIcons';
import { Container } from '../../components/ui/Container';
import { SectionHeading } from '../../components/ui/SectionHeading';
import { ErrorState } from '../../components/ui/ErrorState';
import { ProductGridSkeleton } from '../../components/category/ProductGridSkeleton';
import { ProductCard } from '../../components/home/ProductCard';
import { getProducts } from '../../api/homeApi';
import type { Product } from '../../types';

/** "ดูทั้งหมด" from the homepage's "สินค้ายอดนิยม" section — same list, just the full page. */
export function PopularProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [status, setStatus] = useState<'loading' | 'error' | 'success'>('loading');

  const load = () => {
    setStatus('loading');
    getProducts()
      .then((result) => {
        setProducts(result);
        setStatus('success');
      })
      .catch(() => setStatus('error'));
  };

  useEffect(load, []);

  return (
    <section className="bg-slate-50 pb-16 pt-8">
      <Container>
        <SectionHeading icon={FlameSolidIcon} title="สินค้ายอดนิยม" />
        {status === 'loading' && <ProductGridSkeleton initialLoad />}
        {status === 'error' && <ErrorState message="โหลดสินค้าไม่สำเร็จ" onRetry={load} />}
        {status === 'success' && (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </Container>
    </section>
  );
}
