import type { CartRecommendationItem, CategoryIconKey } from '../../types/index';
import { cpuProducts } from '../products/cpuProducts';
import { gpuProducts } from '../products/gpuProducts';
import { motherboardProducts } from '../products/motherboardProducts';
import { ramProducts } from '../products/ramProducts';
import { storageProducts } from '../products/storageProducts';
import { psuProducts } from '../products/psuProducts';
import { caseProducts } from '../products/caseProducts';
import { coolingProducts } from '../products/coolingProducts';

function pick<T extends { id: string; name: string; brand: string; price: number; imageUrl?: string }>(
  items: T[],
  category: CategoryIconKey,
  subtitle: (item: T) => string,
): CartRecommendationItem[] {
  return items.map((item) => ({
    id: item.id,
    name: item.name,
    slug: item.id,
    price: item.price,
    category,
    brand: item.brand,
    imageUrl: item.imageUrl,
    subtitle: subtitle(item),
  }));
}

/**
 * Mock for GET /products/recommendations — only served when the backend is unreachable
 * or API_MODE is "mock" (see api/recommendationApi.ts).
 * Small cross-category upsell pool for the cart drawer's "สินค้าที่คุณอาจสนใจ" section.
 * Deliberately a curated slice of each category (not the full catalog) so the
 * drawer's recommendation list stays short and fast to scan.
 */
export const cartRecommendations: CartRecommendationItem[] = [
  ...pick(coolingProducts.slice(0, 3), 'cooling', (item) => item.type),
  ...pick(storageProducts.slice(0, 3), 'storage', (item) => item.type),
  ...pick(psuProducts.slice(0, 2), 'psu', () => 'พาวเวอร์ซัพพลาย'),
  ...pick(ramProducts.slice(0, 2), 'ram', () => 'แรม'),
  ...pick(caseProducts.slice(0, 2), 'case', () => 'เคส'),
  ...pick(motherboardProducts.slice(0, 2), 'motherboard', () => 'เมนบอร์ด'),
  ...pick(gpuProducts.slice(0, 2), 'gpu', () => 'การ์ดจอ'),
  ...pick(cpuProducts.slice(0, 2), 'cpu', () => 'ซีพียู'),
];
