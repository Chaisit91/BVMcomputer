import { useCallback, useMemo } from 'react';
import { useCatalogs } from './useCatalogs';
import type { UpgradeComponentKey, UpgradeProduct } from '../types/upgrade';

const AIR_COOLER = ['air-cooler'] as const;
const NONE = [] as const;

/**
 * Product page URL for an upgrade product. The upgrade flow's "cooling" slot holds CPU coolers,
 * whose pages live under air-cooler / liquid-cooler (the "cooling" category is case fans), so a
 * cooler's URL needs the air-cooler list — loaded (from the shared catalog cache) only when
 * `needsCoolers` is true.
 */
export function useUpgradeProductHref(needsCoolers: boolean) {
  const { catalogs } = useCatalogs<(typeof AIR_COOLER)[number]>(needsCoolers ? AIR_COOLER : NONE);
  const airCoolerIds = useMemo(() => new Set((catalogs['air-cooler'] ?? []).map((p) => p.id)), [catalogs]);

  return useCallback(
    (product: Pick<UpgradeProduct, 'productId'> & { category: UpgradeComponentKey }) => {
      const slug = product.category === 'cooling' ? (airCoolerIds.has(product.productId) ? 'air-cooler' : 'liquid-cooler') : product.category;
      return `/product/${slug}/${product.productId}`;
    },
    [airCoolerIds],
  );
}
