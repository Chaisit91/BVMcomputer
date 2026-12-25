import { apiGet, withMockFallback } from './request';

/**
 * Slug the "how to check your PC spec" posters are stored under. They reuse the existing banner
 * system: admin-web → "จัดการโฆษณาและแบนเนอร์" → "แบนเนอร์หัวหน้าเพจ", page
 * "โปสเตอร์คู่มือตรวจสอบสเปคคอม". So the backend needs no new table or route, and the usual
 * banner rules apply (active flag, start/end dates, sortOrder for display order).
 */
export const SPEC_GUIDE_POSTER_SLUG = 'spec-guide';

export interface GuidePoster {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
}

interface BannerResponse {
  id: string;
  title?: string;
  subtitle?: string;
  imageUrl?: string;
}

/**
 * Posters currently live for the guide page, in the order the admin set. Only banners that have
 * an uploaded image are returned. There is no mock fallback: with no posters, the page shows its
 * built-in text guide instead.
 */
export const getSpecGuidePosters = (): Promise<GuidePoster[]> =>
  withMockFallback(
    `GET /banners?type=category_hero&categorySlug=${SPEC_GUIDE_POSTER_SLUG}`,
    () => apiGet<BannerResponse[]>('/banners', { type: 'category_hero', categorySlug: SPEC_GUIDE_POSTER_SLUG }),
    () => [] as BannerResponse[],
  ).then((banners) =>
    banners
      .filter((banner) => Boolean(banner.imageUrl))
      .map((banner) => ({
        id: banner.id,
        title: banner.title ?? '',
        subtitle: banner.subtitle ?? '',
        imageUrl: banner.imageUrl as string,
      })),
  );
