import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import {
  getCategories,
  getHeroBanners,
  getMiniPromoLeft,
  getMiniPromoRight,
  getProducts,
  getPromoBanners,
  getSpecialDeals,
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
  status: 'idle',
};

// The sections are independent of each other, so fetch them all in parallel
// with Promise.all instead of chaining sequential requests.
export const fetchHomeData = createAsyncThunk('home/fetchHomeData', async () => {
  const [categories, products, heroBanners, promoBanners, specialDeals, miniPromoLeft, miniPromoRight] = await Promise.all([
    getCategories(),
    getProducts(),
    getHeroBanners(),
    getPromoBanners(),
    getSpecialDeals(),
    getMiniPromoLeft(),
    getMiniPromoRight(),
  ]);
  return { categories, products, heroBanners, promoBanners, specialDeals, miniPromoLeft, miniPromoRight };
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
      })
      .addCase(fetchHomeData.rejected, (state) => {
        state.status = 'failed';
      });
  },
});

export default homeSlice.reducer;
