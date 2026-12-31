import { cpuProducts, type CpuProduct } from '../products/cpuProducts';
import { gpuProducts, type GpuProduct } from '../products/gpuProducts';
import { motherboardProducts, type MotherboardProduct } from '../products/motherboardProducts';
import { ramProducts, type RamProduct } from '../products/ramProducts';
import { storageProducts, type StorageProduct } from '../products/storageProducts';
import { psuProducts, type PsuProduct } from '../products/psuProducts';
import { caseProducts, type CaseProduct } from '../products/caseProducts';
import { coolingProducts, type CoolingProduct } from '../products/coolingProducts';
import { desktopPcProducts, type DesktopPcProduct } from '../products/desktopPcProducts';
import { pcSetProducts, type PcSetProduct } from '../products/pcSetProducts';

/**
 * Category slug (as used in URLs and API calls) -> the product shape the backend
 * returns for it. Everything that loads products by category is typed off this map,
 * so `getCategoryProducts('gpu')` is known to resolve to `GpuProduct[]`.
 */
export interface CategoryProductMap {
  cpu: CpuProduct;
  gpu: GpuProduct;
  motherboard: MotherboardProduct;
  ram: RamProduct;
  storage: StorageProduct;
  psu: PsuProduct;
  case: CaseProduct;
  /** ซิงค์ลม / ชุดน้ำ (CPU coolers) and พัดลม (case fans) share one card shape. */
  'air-cooler': CoolingProduct;
  'liquid-cooler': CoolingProduct;
  cooling: CoolingProduct;
  'desktop-pc': DesktopPcProduct;
  'pc-sets': PcSetProduct;
}

export type ProductCategorySlug = keyof CategoryProductMap;

export type CatalogLists = { [K in ProductCategorySlug]: CategoryProductMap[K][] };

export const productCategorySlugs: ProductCategorySlug[] = [
  'cpu',
  'gpu',
  'motherboard',
  'ram',
  'storage',
  'psu',
  'case',
  'air-cooler',
  'liquid-cooler',
  'cooling',
  'desktop-pc',
  'pc-sets',
];

export function isProductCategorySlug(value: string): value is ProductCategorySlug {
  return (productCategorySlugs as string[]).includes(value);
}

/** Bundled mock catalog — only served when the backend is unreachable or API_MODE is "mock". */
export const mockCatalog: CatalogLists = {
  cpu: cpuProducts,
  gpu: gpuProducts,
  motherboard: motherboardProducts,
  ram: ramProducts,
  storage: storageProducts,
  psu: psuProducts,
  case: caseProducts,
  'air-cooler': coolingProducts.filter((p) => p.type === 'Air Cooler'),
  'liquid-cooler': coolingProducts.filter((p) => p.type === 'AIO Liquid Cooler'),
  cooling: [],
  'desktop-pc': desktopPcProducts,
  'pc-sets': pcSetProducts,
};
