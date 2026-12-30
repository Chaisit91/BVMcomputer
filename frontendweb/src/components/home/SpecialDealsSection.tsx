import { useEffect, useState } from 'react';
import { FiChevronRight } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { Container } from '../ui/Container';
import { SectionHeader } from '../ui/SectionHeader';
import { Skeleton } from '../ui/Skeleton';
import { BoltGradientIcon } from '../ui/SectionIcons';
import { SpecialDealCard } from './SpecialDealCard';

export function SpecialDealsSection() {
  const { specialDeals, specialDealsAt, status } = useAppSelector((state) => state.home);
  const [now, setNow] = useState(() => Date.now());
  // From when the deals were loaded, not from when this section appeared: coming back to the home page must not rewind it.
  const secondsElapsed = Math.max(0, Math.floor((now - specialDealsAt) / 1000));

  // Real side effect: tick the shared countdown forward every second.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <section id="special-deals" className="bg-slate-50 pb-10">
      <Container>
        <SectionHeader
          icon={BoltGradientIcon}
          iconClassName="animate-bolt-pulse motion-reduce:animate-none"
          title={
            <>
              Special <span className="text-brand">deals</span>
            </>
          }
          badge="HOT"
          action={
            <Link
              to="/deals"
              className="flex shrink-0 items-center gap-1 text-sm font-medium text-brand hover:text-brand-dark"
            >
              ดูทั้งหมด
              <FiChevronRight aria-hidden="true" />
            </Link>
          }
        />

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {status === 'loading' && specialDeals.length === 0
            ? Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-80" />)
            : specialDeals.map((deal) => (
                <SpecialDealCard
                  key={deal.id}
                  deal={deal}
                  remainingSeconds={deal.endsInSeconds - secondsElapsed}
                />
              ))}
        </div>
      </Container>
    </section>
  );
}
