import { useCallback, useMemo } from 'react';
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
 * own shape, for the PC builder's spec filters (data/catalog/buildFilters.ts).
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
  // Product page URL. A cooler's page lives under its own category (air-cooler / liquid-cooler), not "cooling".
  const airCoolerIds = useMemo(() => new Set((coolers.catalogs['air-cooler'] ?? []).map((p) => p.id)), [coolers.catalogs]);
  const productHref = useCallback(
    (productId: string) => {
      const slug = isCooling ? (airCoolerIds.has(productId) ? 'air-cooler' : 'liquid-cooler') : component;
      return `/product/${slug}/${productId}`;
    },
    [isCooling, airCoolerIds, component],
  );

  if (isCooling) {
    return { products: upgradeProducts, catalogProducts: products, productHref, status: coolers.status, error: coolers.error, reload: coolers.reload };
  }
  return { products: upgradeProducts, catalogProducts: products, productHref, status: single.status, error: single.error, reload: single.reload };
}
