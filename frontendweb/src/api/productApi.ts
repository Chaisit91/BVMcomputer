import { ApiError } from './apiError';
import { apiGet, mockDelay, withMockFallback } from './request';
import {
  mockCatalog,
  productCategorySlugs,
  type CategoryProductMap,
  type ProductCategorySlug,
} from '../data/catalog/catalog';

// Admin-entered spec fields (brand, socket, series, ...) sometimes carry a stray
// leading tab/newline or an invisible formatting character (zero-width space, a
// left/right-mark) typed by accident — invisible on screen, but it splits what
// should be one filter option into two ("LGA 1700" vs "\tLGA 1700"). Stripped
// once here so every consumer (filters, display, grouping) sees the same string.
const INVISIBLE_CHARS = /[\u200B-\u200F\u202A-\u202E\uFEFF]/g;
function normalizeText(value: string): string {
  return value.replace(INVISIBLE_CHARS, '').trim();
}
function normalizeProduct<T extends object>(product: T): T {
  const normalized = { ...product } as Record<string, unknown>;
  for (const [key, value] of Object.entries(normalized)) {
    if (typeof value === 'string') normalized[key] = normalizeText(value);
  }
  return normalized as T;
}

/** Compact, category-agnostic product row returned by search. */
export interface ProductSummary {
  id: string;
  categorySlug: ProductCategorySlug;
  name: string;
  brand: string;
  price: number;
  inStock: boolean;
  imageUrl?: string;
  badge?: string;
}

/** GET /products?category={slug} — every product in one category. */
export async function getCategoryProducts<K extends ProductCategorySlug>(slug: K): Promise<CategoryProductMap[K][]> {
  const items = await withMockFallback(
    `GET /products?category=${slug}`,
    () => apiGet<CategoryProductMap[K][]>('/products', { category: slug }),
    async () => {
      await mockDelay();
      return mockCatalog[slug];
    },
  );
  return items.map(normalizeProduct);
}

/** GET /products/{slug}/{id} — one product, or null when it doesn't exist (404). */
export async function getCategoryProduct<K extends ProductCategorySlug>(
  slug: K,
  id: string,
): Promise<CategoryProductMap[K] | null> {
  try {
    const product = await withMockFallback(
      `GET /products/${slug}/:id`,
      () => apiGet<CategoryProductMap[K]>(`/products/${slug}/${encodeURIComponent(id)}`),
      async () => {
        await mockDelay();
        const found = (mockCatalog[slug] as CategoryProductMap[K][]).find((product) => product.id === id);
        return found ?? null;
      },
    );
    return product && normalizeProduct(product);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

function toSummary(slug: ProductCategorySlug, product: CategoryProductMap[ProductCategorySlug]): ProductSummary {
  return {
    id: product.id,
    categorySlug: slug,
    name: product.name,
    brand: product.brand,
    price: product.price,
    inStock: product.inStock,
    imageUrl: product.imageUrl,
    badge: product.badge,
  };
}

/** GET /products/search?q={query} — name/brand search across every category. */
export function searchProducts(query: string): Promise<ProductSummary[]> {
  return withMockFallback(
    'GET /products/search',
    () => apiGet<ProductSummary[]>('/products/search', { q: query }),
    async () => {
      await mockDelay();
      const q = query.trim().toLowerCase();
      if (!q) return [];
      return productCategorySlugs.flatMap((slug) =>
        mockCatalog[slug]
          .filter((product) => `${product.brand} ${product.name}`.toLowerCase().includes(q))
          .map((product) => toSummary(slug, product)),
      );
    },
  );
}
