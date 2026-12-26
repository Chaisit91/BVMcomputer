import { apiGet, withMockFallback } from './request';
import { mockCategories, mockProducts, mockSpecialDeals } from './mockData';
import type { Category, MiniPromoBanner, Product, PromoBanner, SpecialDeal } from '../types';

export const getCategories = (): Promise<Category[]> =>
  withMockFallback('GET /categories', () => apiGet<Category[]>('/categories'), () => mockCategories);

export const getProducts = (): Promise<Product[]> =>
  withMockFallback('GET /products/popular', () => apiGet<Product[]>('/products/popular'), () => mockProducts);

// Banners are pure admin content ("จัดการโฆษณาและแบนเนอร์") — no mock fallback, so an empty
// response (or the backend being unreachable) just hides that homepage section.
export const getHeroBanners = (): Promise<PromoBanner[]> =>
  withMockFallback('GET /banners?type=hero', () => apiGet<PromoBanner[]>('/banners', { type: 'hero' }), () => []);

export const getPromoBanners = (): Promise<PromoBanner[]> =>
  withMockFallback('GET /banners?type=promo', () => apiGet<PromoBanner[]>('/banners', { type: 'promo' }), () => []);

export const getSpecialDeals = (): Promise<SpecialDeal[]> =>
  withMockFallback('GET /deals/special', () => apiGet<SpecialDeal[]>('/deals/special'), () => mockSpecialDeals);

export const getMiniPromoLeft = (): Promise<MiniPromoBanner[]> =>
  withMockFallback('GET /banners?type=mini_promo_left', () => apiGet<MiniPromoBanner[]>('/banners', { type: 'mini_promo_left' }), () => []);

export const getMiniPromoRight = (): Promise<MiniPromoBanner[]> =>
  withMockFallback('GET /banners?type=mini_promo_right', () => apiGet<MiniPromoBanner[]>('/banners', { type: 'mini_promo_right' }), () => []);

// The two side-by-side image banners between คอมเซ็ตแนะนำ and สินค้ามาใหม่, plus the full-width
// banner between สินค้าขายดี and บทความและรีวิว — same admin-managed, no-mock-fallback pattern.
export const getImageBannerLeft = (): Promise<PromoBanner[]> =>
  withMockFallback('GET /banners?type=image_banner_left', () => apiGet<PromoBanner[]>('/banners', { type: 'image_banner_left' }), () => []);

export const getImageBannerRight = (): Promise<PromoBanner[]> =>
  withMockFallback('GET /banners?type=image_banner_right', () => apiGet<PromoBanner[]>('/banners', { type: 'image_banner_right' }), () => []);

export const getWideBanner = (): Promise<PromoBanner[]> =>
  withMockFallback('GET /banners?type=wide_banner', () => apiGet<PromoBanner[]>('/banners', { type: 'wide_banner' }), () => []);

export const getRecommendedPcSets = (): Promise<Product[]> =>
  withMockFallback('GET /products/recommended-pc-sets', () => apiGet<Product[]>('/products/recommended-pc-sets'), () => mockProducts);

// No mock fallback: with no backend the section just stays empty rather than showing made-up sellers.
export const getBestSellers = (): Promise<Product[]> =>
  withMockFallback('GET /products/best-sellers', () => apiGet<Product[]>('/products/best-sellers'), () => []);

export const getNewArrivals = (): Promise<Product[]> =>
  withMockFallback('GET /products/new-arrivals', () => apiGet<Product[]>('/products/new-arrivals'), () => mockProducts);
