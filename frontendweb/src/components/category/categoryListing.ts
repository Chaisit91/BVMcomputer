export type CategoryView = 'grid' | 'list';
export type CategorySort = 'popular' | 'price-asc' | 'price-desc';

/** Props CategoryListingPage passes to the shared CategoryFilterSidebar. */
export interface CategoryFilterSidebarProps<F> {
  title: string;
  count: number;
  sort: CategorySort;
  onSortChange: (value: CategorySort) => void;
  view: CategoryView;
  onViewChange: (value: CategoryView) => void;
  priceCeiling: number;
  filters: F;
  onChange: (next: F) => void;
  onClear: () => void;
}

/** "ยอดนิยม" = most units sold first; products that sold the same keep the shop's own order. */
export function sortProducts<T extends { price: number; soldCount?: number }>(products: T[], sort: CategorySort): T[] {
  if (sort === 'price-asc') return [...products].sort((a, b) => a.price - b.price);
  if (sort === 'price-desc') return [...products].sort((a, b) => b.price - a.price);
  return [...products].sort((a, b) => (b.soldCount ?? 0) - (a.soldCount ?? 0));
}

/**
 * Distinct, non-empty values a filter checkbox group should offer — read from the
 * products actually loaded, not a hand-maintained guess list, so a box only ever
 * shows up when it will actually match something, and nothing admin-entered is missed.
 */
export function facetValues<T>(products: T[], getValue: (product: T) => string | null | undefined): string[] {
  return Array.from(new Set(products.map(getValue).map((value) => value?.trim() ?? '').filter(Boolean))).sort(
    (left, right) => left.localeCompare(right, undefined, { numeric: true, sensitivity: 'base' }),
  );
}
