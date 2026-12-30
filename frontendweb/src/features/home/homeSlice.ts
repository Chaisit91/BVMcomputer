import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import {
  getCategories,
  getHeroBanners,
  getImageBannerLeft,
  getImageBannerRight,
  getMiniPromoLeft,
  getMiniPromoRight,
  getNewArrivals,
  getBestSellers,
  getProducts,
  getPromoBanners,
  getRecommendedPcSets,
  getSpecialDeals,
  getWideBanner,
} from '../../api/homeApi';
import type { Category, MiniPromoBanner, Product, PromoBanner, SpecialDeal } from '../../types';

interface HomeState {
  categories: Category[];
  products: Product[];
  heroBanners: PromoBanner[];
  promoBanners: PromoBanner[];
  specialDeals: SpecialDeal[];
  /** When `specialDeals` was loaded — each deal's endsInSeconds counts from here. */
  specialDealsAt: number;
  miniPromoLeft: MiniPromoBanner[];
  miniPromoRight: MiniPromoBanner[];
  imageBannerLeft: PromoBanner[];
  imageBannerRight: PromoBanner[];
  wideBanner: PromoBanner[];
  recommendedPcSets: Product[];
  newArrivals: Product[];
  bestSellers: Product[];
  status: 'idle' | 'loading' | 'succeeded' | 'failed';
}

const initialState: HomeState = {
  categories: [],
  products: [],
  heroBanners: [],
  promoBanners: [],
  specialDeals: [],
  specialDealsAt: 0,
  miniPromoLeft: [],
  miniPromoRight: [],
  imageBannerLeft: [],
  imageBannerRight: [],
  wideBanner: [],
  recommendedPcSets: [],
  newArrivals: [],
  bestSellers: [],
  status: 'idle',
};

type HomeSections = Omit<HomeState, 'status' | 'specialDealsAt'>;

const loaders: { [K in keyof HomeSections]: () => Promise<HomeSections[K]> } = {
  categories: getCategories,
  products: getProducts,
  heroBanners: getHeroBanners,
  promoBanners: getPromoBanners,
  specialDeals: getSpecialDeals,
  miniPromoLeft: getMiniPromoLeft,
  miniPromoRight: getMiniPromoRight,
  imageBannerLeft: getImageBannerLeft,
  imageBannerRight: getImageBannerRight,
  wideBanner: getWideBanner,
  recommendedPcSets: getRecommendedPcSets,
  newArrivals: getNewArrivals,
  bestSellers: getBestSellers,
};

// The sections are independent of each other: fetched in parallel, and one that fails leaves only
// itself out. The page counts as failed when nothing at all could be loaded.
export const fetchHomeData = createAsyncThunk('home/fetchHomeData', async () => {
  const names = Object.keys(loaders) as (keyof HomeSections)[];
  const results = await Promise.allSettled(names.map((name) => loaders[name]()));
  if (results.every((result) => result.status === 'rejected')) throw new Error('home unavailable');
  const loaded: Partial<HomeSections> = Object.fromEntries(
    names.flatMap((name, index) => {
      const result = results[index];
      return result.status === 'fulfilled' ? [[name, result.value]] : [];
    }),
  );
  return { loaded, at: Date.now() };
});

const homeSlice = createSlice({
  name: 'home',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchHomeData.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(fetchHomeData.fulfilled, (state, action) => {
        state.status = 'succeeded';
        Object.assign(state, action.payload.loaded);
        if (action.payload.loaded.specialDeals) state.specialDealsAt = action.payload.at;
      })
      .addCase(fetchHomeData.rejected, (state) => {
        state.status = 'failed';
      });
  },
});

export default homeSlice.reducer;
