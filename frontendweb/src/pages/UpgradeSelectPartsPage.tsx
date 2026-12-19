import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiCheck } from 'react-icons/fi';
import { Container } from '../components/ui/Container';
import { ErrorState } from '../components/ui/ErrorState';
import { ProductPagination } from '../components/category/ProductPagination';
import { UpgradeStepIndicator } from '../components/upgrade/UpgradeStepIndicator';
import { UpgradeProductCard } from '../components/upgrade/UpgradeProductCard';
import { UpgradeCurrentSpecSidebar } from '../components/upgrade/UpgradeCurrentSpecSidebar';
import { BuildSearchFilter } from '../components/build/BuildSearchFilter';
import { browseStep, buildStepTitles, emptyBrowseState, filterOptionsFor, hasActiveBrowse, type BrowseState } from '../data/buildFilters';
import { categoryIcons } from '../components/home/categoryIcons';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { addToCart } from '../features/cart/cartSlice';
import { clearUpgrades, removeUpgrade, toggleUpgrade } from '../features/upgrade/upgradeSlice';
import { useUpgradeProducts } from '../hooks/useUpgradeProducts';
import { cn } from '../lib/cn';
import type { UpgradeComponentKey, UpgradeProduct } from '../types/upgrade';

// Mainboard isn't a tab here on purpose — it appears in the sidebar as part of the current
// spec, but swapping it isn't offered in this step.
const tabs: { key: UpgradeComponentKey; label: string }[] = [
  { key: 'cpu', label: 'CPU' },
  { key: 'gpu', label: 'GPU' },
  { key: 'ram', label: 'RAM' },
  { key: 'storage', label: 'Storage' },
  { key: 'psu', label: 'PSU' },
  { key: 'cooling', label: 'CPU Cooler' },
  { key: 'case', label: 'Case' },
];

const PAGE_SIZE = 12;

/**
 * Step 2 of the upgrade flow — pick the actual products that should replace the customer's
 * current parts. Picks live in the shared `upgrade` slice (max one per category, click again
 * to un-pick), and the sidebar shows the resulting old → new spec in real time. Search, spec
 * filters and sort are the PC builder's (BuildSearchFilter + data/buildFilters.ts).
 */
export function UpgradeSelectPartsPage() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { currentSpec, upgrades } = useAppSelector((state) => state.upgrade);

  const [activeKey, setActiveKey] = useState<UpgradeComponentKey>('cpu');
  const [page, setPage] = useState(1);
  const [browse, setBrowse] = useState<BrowseState>(emptyBrowseState);

  // The active tab's list comes from the Redux catalog (fetched once per category, then cached).
  const { products: loadedProducts, catalogProducts, status, error, reload: retryLoad } = useUpgradeProducts(activeKey);
  // null = still loading; a failed load shows the error state instead of an empty grid.
  const products = useMemo(
    () => (status === 'succeeded' ? loadedProducts : status === 'failed' ? [] : null),
    [status, loadedProducts],
  );
  const loadError = status === 'failed' ? (error ?? 'โหลดข้อมูลสินค้าไม่สำเร็จ') : null;

  // Filtered on the catalog's own fields (socket, chipset, VRAM ...), shown as upgrade products.
  const matchingProducts = useMemo(() => {
    if (!products) return [];
    const byId = new Map(products.map((p) => [p.productId, p]));
    return browseStep(activeKey, catalogProducts as never[], browse).flatMap((p: { id: string }) => byId.get(p.id) ?? []);
  }, [products, catalogProducts, activeKey, browse]);
  // Dropdown choices come from the whole category, so they stay put while filtering.
  const filterFields = useMemo(
    () =>
      filterOptionsFor(activeKey, catalogProducts as never[]).map((field) => ({ ...field, value: browse.filters[field.key] ?? '' })),
    [activeKey, catalogProducts, browse.filters],
  );

  const totalPages = Math.max(1, Math.ceil(matchingProducts.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visibleProducts = matchingProducts.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const Icon = categoryIcons[activeKey];

  const handleTabChange = (key: UpgradeComponentKey) => {
    setActiveKey(key);
    setPage(1);
    setBrowse(emptyBrowseState);
  };

  const updateBrowse = (next: BrowseState) => {
    setBrowse(next);
    setPage(1);
  };

  const handleAddToCart = (product: UpgradeProduct) => {
    dispatch(
      addToCart({
        id: product.productId,
        name: product.name,
        slug: product.productId,
        price: product.price,
        category: product.category,
        brand: product.brand,
        skuCode: product.sku,
        imageUrl: product.image,
      }),
    );
  };

  return (
    <section className="bg-slate-50 pb-10 pt-6">
      <Container>
        <UpgradeStepIndicator currentStep={2} />

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_320px]">
          <div className="min-w-0">
            <h1 className="flex items-center gap-2.5 text-2xl font-bold text-ink">
              <span className="h-7 w-1.5 rounded-full bg-brand" aria-hidden="true" />
              เลือกชิ้นส่วนที่ต้องการอัปเกรด
            </h1>
            <p className="mt-1 pl-4 text-sm text-slate-500">
              เลือกสินค้าที่คุณสนใจได้ด้วยตัวเอง จากนั้น AI จะช่วยตรวจสอบความเหมาะสมในขั้นตอนถัดไป
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              {tabs.map((tab) => {
                const TabIcon = categoryIcons[tab.key];
                const isActive = tab.key === activeKey;
                const hasPick = Boolean(upgrades[tab.key]);
                return (
                  <button
                    key={tab.key}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => handleTabChange(tab.key)}
                    className={cn(
                      'flex h-10 items-center gap-2 rounded-lg border px-4 text-sm font-semibold transition-colors',
                      isActive
                        ? 'border-brand bg-brand text-white'
                        : 'border-slate-200 bg-white text-ink hover:border-brand hover:text-brand',
                    )}
                  >
                    <TabIcon size={16} aria-hidden="true" />
                    {tab.label}
                    {hasPick && (
                      <span
                        className={cn(
                          'flex h-4 w-4 items-center justify-center rounded-full',
                          isActive ? 'bg-white text-brand' : 'bg-brand text-white',
                        )}
                        aria-label="เลือกแล้ว"
                      >
                        <FiCheck size={10} strokeWidth={3} aria-hidden="true" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* No outer card here on purpose — product cards sit directly on the page background. */}
            <div className="mt-6">
              {status === 'succeeded' && (
                <BuildSearchFilter
                  title={buildStepTitles[activeKey]}
                  count={matchingProducts.length}
                  query={browse.query}
                  onQueryChange={(query) => updateBrowse({ ...browse, query })}
                  filters={filterFields}
                  onFilterChange={(key, value) => updateBrowse({ ...browse, filters: { ...browse.filters, [key]: value } })}
                  sort={browse.sort}
                  onSortChange={(sort) => updateBrowse({ ...browse, sort })}
                  canClear={hasActiveBrowse(browse)}
                  onClear={() => updateBrowse({ ...emptyBrowseState, sort: browse.sort })}
                />
              )}

              <div className="mt-4">
                {products === null ? (
                  <div className="py-16 text-center text-sm text-slate-400">กำลังโหลดสินค้า...</div>
                ) : loadError ? (
                  <ErrorState message={loadError} onRetry={retryLoad} />
                ) : visibleProducts.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 py-16 text-center text-sm text-slate-400">
                    ไม่พบสินค้าที่ตรงกับตัวกรองที่เลือก
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                    {visibleProducts.map((product) => (
                      <UpgradeProductCard
                        key={product.productId}
                        product={product}
                        icon={Icon}
                        selected={upgrades[activeKey]?.productId === product.productId}
                        onToggle={() => dispatch(toggleUpgrade({ key: activeKey, product }))}
                        onAddToCart={() => handleAddToCart(product)}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>

            {totalPages > 1 && (
              <ProductPagination
                currentPage={currentPage}
                totalPages={totalPages}
                pageSize={PAGE_SIZE}
                totalItems={matchingProducts.length}
                onPageChange={setPage}
              />
            )}
          </div>

          <UpgradeCurrentSpecSidebar
            currentSpec={currentSpec}
            upgrades={upgrades}
            onRemoveUpgrade={(key) => dispatch(removeUpgrade(key))}
            onClearUpgrades={() => dispatch(clearUpgrades())}
            onContinue={() => navigate('/upgrade-pc/analyze')}
          />
        </div>
      </Container>
    </section>
  );
}
