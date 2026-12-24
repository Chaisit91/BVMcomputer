import { apiGet, withMockFallback } from './request';

/**
 * Admin-managed header image for a product category page (or the build/upgrade-advisor
 * pages) — see admin-web's "จัดการโฆษณาและแบนเนอร์" → "แบนเนอร์หัวหน้าเพจ". No mock fallback
 * (same policy as the other banner sections): until an admin uploads one, the page just keeps
 * its existing text-only hero.
 */
export const getCategoryHeroImage = (categorySlug: string): Promise<string | undefined> =>
  withMockFallback(
    `GET /banners?type=category_hero&categorySlug=${categorySlug}`,
    () => apiGet<{ imageUrl?: string }[]>('/banners', { type: 'category_hero', categorySlug }),
    () => [],
  ).then((banners) => banners[0]?.imageUrl || undefined);
