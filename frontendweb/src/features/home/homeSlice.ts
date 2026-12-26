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

// The sections are independent of each other, so fetch them all in parallel
// with Promise.all instead of chaining sequential requests.
export const fetchHomeData = createAsyncThunk('home/fetchHomeData', async () => {
  const [
    categories,
    products,
    heroBanners,
    promoBanners,
    specialDeals,
    miniPromoLeft,
    miniPromoRight,
    imageBannerLeft,
    imageBannerRight,
    wideBanner,
    recommendedPcSets,
    newArrivals,
    bestSellers,
  ] = await Promise.all([
    getCategories(),
    getProducts(),
    getHeroBanners(),
    getPromoBanners(),
    getSpecialDeals(),
    getMiniPromoLeft(),
    getMiniPromoRight(),
    getImageBannerLeft(),
    getImageBannerRight(),
    getWideBanner(),
    getRecommendedPcSets(),
    getNewArrivals(),
    getBestSellers(),
  ]);
  return {
    categories,
    products,
    heroBanners,
    promoBanners,
    specialDeals,
    miniPromoLeft,
    miniPromoRight,
    imageBannerLeft,
    imageBannerRight,
    wideBanner,
    recommendedPcSets,
    newArrivals,
    bestSellers,
  };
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
        state.categories = action.payload.categories;
        state.products = action.payload.products;
        state.heroBanners = action.payload.heroBanners;
        state.promoBanners = action.payload.promoBanners;
        state.specialDeals = action.payload.specialDeals;
        state.miniPromoLeft = action.payload.miniPromoLeft;
        state.miniPromoRight = action.payload.miniPromoRight;
        state.imageBannerLeft = action.payload.imageBannerLeft;
        state.imageBannerRight = action.payload.imageBannerRight;
        state.wideBanner = action.payload.wideBanner;
        state.recommendedPcSets = action.payload.recommendedPcSets;
        state.newArrivals = action.payload.newArrivals;
        state.bestSellers = action.payload.bestSellers;
      })
      .addCase(fetchHomeData.rejected, (state) => {
        state.status = 'failed';
      });
  },
});

export default homeSlice.reducer;
