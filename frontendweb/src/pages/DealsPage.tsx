import { useEffect, useState } from 'react';
import { BoltGradientIcon } from '../components/ui/SectionIcons';
import { Container } from '../components/ui/Container';
import { ErrorState } from '../components/ui/ErrorState';
import { ProductGridSkeleton } from '../components/category/ProductGridSkeleton';
import { SpecialDealCard } from '../components/home/SpecialDealCard';
import { getSpecialDeals } from '../api/homeApi';
import type { SpecialDeal } from '../types';

/** "ดูทั้งหมด" from the homepage's "Special deals" section — same list, just the full page. */
export function DealsPage() {
  const [deals, setDeals] = useState<SpecialDeal[]>([]);
  const [status, setStatus] = useState<'loading' | 'error' | 'success'>('loading');
  const [secondsElapsed, setSecondsElapsed] = useState(0);

  const load = () => {
    setStatus('loading');
    getSpecialDeals()
      .then((result) => {
        setDeals(result);
        setStatus('success');
      })
      .catch(() => setStatus('error'));
  };

  useEffect(load, []);

  // Real side effect: tick the shared countdown forward every second (same as SpecialDealsSection).
  useEffect(() => {
    const timer = setInterval(() => setSecondsElapsed((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <section className="bg-slate-50 pb-16 pt-8">
      <Container>
        <div className="mb-5 flex items-center gap-3">
          <BoltGradientIcon className="h-[27px] w-[27px] shrink-0 animate-bolt-pulse drop-shadow-[0_3px_8px_rgba(220,38,38,0.35)] motion-reduce:animate-none" />
          <h1 className="flex items-center gap-1.5 text-[23px] font-extrabold tracking-tight text-[#18181B]">
            Special
            <span className="bg-gradient-to-r from-[#DC2626] to-[#F97316] bg-clip-text text-transparent">deals</span>
            <span className="ml-1.5 rounded-md bg-[#DC2626] px-2 py-0.5 text-[10.5px] font-bold leading-4 tracking-normal text-white">
              HOT
            </span>
          </h1>
        </div>
        {status === 'loading' && <ProductGridSkeleton initialLoad />}
        {status === 'error' && <ErrorState message="โหลดดีลไม่สำเร็จ" onRetry={load} />}
        {status === 'success' && (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {deals.map((deal) => (
              <SpecialDealCard key={deal.id} deal={deal} remainingSeconds={deal.endsInSeconds - secondsElapsed} />
            ))}
          </div>
        )}
      </Container>
    </section>
  );
}
