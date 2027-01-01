import { useEffect, useMemo, useRef, useState } from 'react';
import { Container } from '../ui/Container';
import { ErrorState } from '../ui/ErrorState';
import { ProductPagination } from './ProductPagination';
import { ProductGridSkeleton } from './ProductGridSkeleton';
import { CategoryHeroBanner } from './CategoryHeroBanner';
import { CategoryFilterSidebar } from './CategoryFilterSidebar';
import { CategoryProductCard } from './CategoryProductCard';
import { CategoryProductListRow } from './CategoryProductListRow';
import { categoryConfigs, type CategoryConfig, type CategoryFilterMap } from './categoryConfigs';
import { useRestoredState } from '../../hooks/useRestoredState';
import { useCategoryProducts } from '../../hooks/useCategoryProducts';
import { facetValues, sortProducts, type CategorySort, type CategoryView } from './categoryListing';
import type { ProductCategorySlug } from '../../data/catalog/catalog';

const PAGE_SIZE = 12;

/**
 * Shared layout + behaviour for every category page: loads the category from the
 * backend (via Redux), then filters, sorts and paginates it. Everything that differs
 * per category (hero text, filter groups, card spec lines, icon) lives in categoryConfigs.
 */
export function CategoryListingPage<K extends ProductCategorySlug>({ slug }: { slug: K }) {
  const config: CategoryConfig<K> = categoryConfigs[slug];
  const { title, sectionId, hero } = config;
  const { defaults: defaultFilters, apply: applyFilters, sections: sectionSources } = config.filters;

  const { products, status, error, reload } = useCategoryProducts(slug);
  const [filters, setFilters] = useRestoredState<CategoryFilterMap[K]>('filters', defaultFilters);
  const [sort, setSort] = useRestoredState<CategorySort>('sort', 'popular');
  const [view, setView] = useRestoredState<CategoryView>('view', 'grid');
  const [page, setPage] = useRestoredState('page', 1);
  const sectionRef = useRef<HTMLElement>(null);

  // config.filters.priceCeiling is just a pre-data-load guess (see categoryConfigs.ts) — real
  // admin-entered prices routinely run well past it, which would otherwise hide them by default
  // (filters.maxPrice starts equal to that guess). Raised once real data's own max price is known.
  const [priceCeiling, setPriceCeiling] = useState(config.filters.priceCeiling);
  useEffect(() => {
    if (products.length === 0) return;
    const realMax = Math.ceil(Math.max(...products.map((p) => p.price)) / 1000) * 1000;
    if (realMax <= priceCeiling) return;
    setPriceCeiling(realMax);
    setFilters((prev) => (prev.maxPrice === defaultFilters.maxPrice ? { ...prev, maxPrice: realMax } : prev));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products]);

  // Checkbox options read from the products actually loaded (see FilterSectionSource) —
  // not a hand-maintained guess list that drifts from what's really in the catalog.
  const sections = useMemo(
    () =>
      sectionSources.map((section) => ({
        field: section.field,
        title: section.title,
        defaultOpen: section.defaultOpen,
        options: facetValues(products, section.valueOf),
      })),
    [sectionSources, products],
  );

  // Pure derived data — no side effect involved, so useMemo (not useEffect) is the right tool.
  const visibleProducts = useMemo(
    () => sortProducts(applyFilters(products, filters), sort),
    [applyFilters, products, filters, sort],
  );

  const totalPages = Math.max(1, Math.ceil(visibleProducts.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageProducts = visibleProducts.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  // Any change to what's being shown starts back at page 1 — ticking a box while scrolled
  // into page 2+ would otherwise silently swap in page 1's products at the same scroll
  // offset (or let the browser's own scroll-clamping snap the page when the result list
  // shrinks), which reads as the page randomly jumping. Scrolling back to the results'
  // top keeps that motion deliberate instead.
  const handleFiltersChange = (next: CategoryFilterMap[K]) => {
    setFilters(next);
    setPage(1);
    // On a phone the filters sit above the results, so scrolling would pull the page away from the box just ticked.
    if (window.matchMedia('(min-width: 1024px)').matches) sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const handleSortChange = (next: CategorySort) => {
    setSort(next);
    setPage(1);
  };
  const handlePageChange = (next: number) => {
    setPage(next);
    sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const isInitialLoad = (status === 'idle' || status === 'loading') && products.length === 0;

  const renderBody = () => {
    if (isInitialLoad) return <ProductGridSkeleton view={view} initialLoad />;
    if (status === 'failed' && products.length === 0) return <ErrorState message={error} onRetry={reload} />;
    if (visibleProducts.length === 0) {
      return (
        <div className="rounded-xl border border-dashed border-slate-200 py-16 text-center text-sm text-slate-400">
          ไม่พบสินค้าที่ตรงกับตัวกรองที่เลือก
        </div>
      );
    }
    return (
      <>
        {view === 'grid' ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {pageProducts.map((product) => (
              <CategoryProductCard key={product.id} slug={slug} product={product} />
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {pageProducts.map((product) => (
              <CategoryProductListRow key={product.id} slug={slug} product={product} />
            ))}
          </div>
        )}

        <ProductPagination
          currentPage={currentPage}
          totalPages={totalPages}
          pageSize={PAGE_SIZE}
          totalItems={visibleProducts.length}
          onPageChange={handlePageChange}
        />
      </>
    );
  };

  return (
    <>
      <CategoryHeroBanner icon={config.icon} categorySlug={slug} {...hero} />

      <section ref={sectionRef} id={sectionId} className="scroll-mt-20 bg-slate-50 pb-16 pt-8">
        <Container>
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
            <CategoryFilterSidebar
              sections={sections}
              title={title}
              count={visibleProducts.length}
              sort={sort}
              onSortChange={handleSortChange}
              view={view}
              onViewChange={setView}
              priceCeiling={priceCeiling}
              filters={filters}
              onChange={handleFiltersChange}
              onClear={() => handleFiltersChange({ ...defaultFilters, maxPrice: priceCeiling })}
            />

            <div className="min-w-0 flex-1">{renderBody()}</div>
          </div>
        </Container>
      </section>
    </>
  );
}
