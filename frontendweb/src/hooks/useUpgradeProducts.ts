import { useMemo } from 'react';
import { useCategoryProducts } from './useCategoryProducts';
import { useCatalogs } from './useCatalogs';
import { toUpgradeProducts } from '../services/upgrade/productSearchService';
import type { UpgradeComponentKey } from '../types/upgrade';

// The upgrade flow's "cooling" slot is the CPU cooler: air + liquid coolers, not case fans.
const COOLER_SLUGS = ['air-cooler', 'liquid-cooler'] as const;
const NO_SLUGS = [] as const;

/**
 * One category's products in the upgrade flow's shape. The list itself comes from (and is
 * cached in) the Redux catalog, so the upgrade pages, the category pages and the PC builder
 * all share a single request per category. `catalogProducts` is the same list in the catalog's
 * own shape, for the PC builder's spec filters (data/buildFilters.ts).
 */
export function useUpgradeProducts(component: UpgradeComponentKey, options?: { enabled?: boolean }) {
  const enabled = options?.enabled ?? true;
  const isCooling = component === 'cooling';
  const single = useCategoryProducts(component, { enabled: enabled && !isCooling });
  const coolers = useCatalogs<(typeof COOLER_SLUGS)[number]>(isCooling && enabled ? COOLER_SLUGS : NO_SLUGS);

  const coolerProducts = useMemo(
    () => [...(coolers.catalogs['air-cooler'] ?? []), ...(coolers.catalogs['liquid-cooler'] ?? [])],
    [coolers.catalogs],
  );
  const products = isCooling ? coolerProducts : single.products;
  const upgradeProducts = useMemo(() => toUpgradeProducts(component, products), [component, products]);

  if (isCooling) {
    return { products: upgradeProducts, catalogProducts: products, status: coolers.status, error: coolers.error, reload: coolers.reload };
  }
  return { products: upgradeProducts, catalogProducts: products, status: single.status, error: single.error, reload: single.reload };
}
