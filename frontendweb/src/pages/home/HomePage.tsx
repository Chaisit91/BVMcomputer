import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { fetchHomeData } from '../../features/home/homeSlice';
import { HeroBanner } from '../../components/home/HeroBanner';
import { PromoCardsSection } from '../../components/home/PromoCardsSection';
import { CategorySection } from '../../components/home/CategorySection';
import { ChoosePathSection } from '../../components/home/ChoosePathSection';
import { ProductSection } from '../../components/home/ProductSection';
import { DualPromoSection } from '../../components/home/DualPromoSection';
import { SpecialDealsSection } from '../../components/home/SpecialDealsSection';
import { RecommendedPcSetsSection } from '../../components/home/RecommendedPcSetsSection';
import { NewArrivalsSection } from '../../components/home/NewArrivalsSection';
import { BestSellersSection } from '../../components/home/BestSellersSection';
import { HomeWideBannerSection } from '../../components/home/HomeWideBannerSection';
import { HomeArticlesSection } from '../../components/home/HomeArticlesSection';
import { HomeImageBannersSection } from '../../components/home/HomeImageBannersSection';
import { ServiceBadges } from '../../components/shared/ServiceBadges';

export function HomePage() {
  const dispatch = useAppDispatch();
  const status = useAppSelector((state) => state.home.status);

  // Real side effect: load homepage content once on mount.
  useEffect(() => {
    if (status === 'idle') {
      void dispatch(fetchHomeData());
    }
  }, [status, dispatch]);

  return (
    <>
      <HeroBanner />
      <PromoCardsSection />
      <CategorySection />
      <ChoosePathSection />
      <ProductSection />
      <DualPromoSection />
      <SpecialDealsSection />
      <RecommendedPcSetsSection />
      <HomeImageBannersSection />
      <NewArrivalsSection />
      <BestSellersSection />
      <HomeWideBannerSection />
      <HomeArticlesSection />
      <ServiceBadges />
    </>
  );
}
