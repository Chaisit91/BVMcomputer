import { getCategoryProducts } from '../../api/productApi';
import { skuFromId } from '../../data/catalog/productLookup';
import type { CategoryProductMap } from '../../data/catalog/catalog';
import type { UpgradeComponentKey, UpgradeProduct } from '../../types/upgrade';

// Same spec-line formulas as the PC-builder (BuildCategoryPage), so a part
// described here and there always reads the same way.
const specLines: { [K in UpgradeComponentKey]: (p: CategoryProductMap[K]) => string[] } = {
  cpu: (p) => [`${p.cores}C/${p.threads}T`, p.clock, p.socket],
  gpu: (p) => [p.memorySize, p.boostClock, p.model],
  motherboard: (p) => [p.chipset, p.socket, p.formFactor],
  ram: (p) => [p.capacity, p.memoryType, p.speed],
  storage: (p) => [p.capacity, p.type, p.readSpeed],
  psu: (p) => [p.wattage, p.certification, p.modular],
  case: (p) => [p.formFactor, p.sidePanel],
  cooling: (p) => [p.type, p.fanSize, p.socket],
};

function toUpgradeProduct<K extends UpgradeComponentKey>(category: K, p: CategoryProductMap[K]): UpgradeProduct {
  return {
    productId: p.id,
    name: p.name,
    brand: p.brand,
    sku: skuFromId(p.id),
    price: p.price,
    category,
    image: p.imageUrl,
    specifications: specLines[category](p),
  };
}

/** Category products (as loaded into the Redux catalog) → the upgrade flow's product shape. */
export function toUpgradeProducts<K extends UpgradeComponentKey>(
  component: K,
  products: CategoryProductMap[K][],
): UpgradeProduct[] {
  return products.map((p) => toUpgradeProduct(component, p));
}

/**
 * Autocomplete filter over an already-loaded category list — the lists are small enough
 * that a round-trip per keystroke isn't worth it. Every word typed must appear somewhere in the
 * brand, name or spec line, in any order ("palit 3050", "16gb ddr4"). Returns every match — the
 * dropdown scrolls — sorted by name; an empty query lists the whole category.
 */
export function filterUpgradeProducts(pool: UpgradeProduct[], query: string): UpgradeProduct[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = words.length
    ? pool.filter((item) => {
        const text = `${item.brand} ${item.name} ${item.specifications.join(' ')}`.toLowerCase();
        return words.every((word) => text.includes(word));
      })
    : pool;
  return [...matches].sort((a, b) => a.name.trim().localeCompare(b.name.trim(), 'en', { numeric: true }));
}

/**
 * Backed by GET /products?category= (via productApi). Used outside React (the in-browser
 * mock analysis); components read the same lists from the Redux catalog via useUpgradeProducts.
 */
export async function listUpgradeProducts(component: UpgradeComponentKey): Promise<UpgradeProduct[]> {
  if (component === 'cooling') {
    // The cooling slot is the CPU cooler: air + liquid coolers, not case fans.
    const [air, liquid] = await Promise.all([getCategoryProducts('air-cooler'), getCategoryProducts('liquid-cooler')]);
    return toUpgradeProducts(component, [...air, ...liquid]);
  }
  return toUpgradeProducts(component, await getCategoryProducts(component));
}
