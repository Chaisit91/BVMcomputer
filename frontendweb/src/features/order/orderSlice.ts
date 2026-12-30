import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { createOrder } from '../../api/orderApi';
import { getErrorMessage } from '../../api/apiError';
import { removeOrdered } from '../cart/cartSlice';
import { clearBuyNow } from '../checkout/checkoutSlice';
import type { CreateOrderRequest, CreateOrderResponse, RequestStatus } from '../../types/api';

interface OrderState {
  status: RequestStatus;
  error: string | null;
  /** The order just placed — drives the checkout success screen. */
  lastOrder: CreateOrderResponse | null;
}

const initialState: OrderState = {
  status: 'idle',
  error: null,
  lastOrder: null,
};

/**
 * A key for this order attempt. Pressing "ชำระเงิน" again after a lost or slow reply sends the same key, so
 * the backend answers with the order it already made instead of making a second one.
 */
let attempt: { body: string; key: string } | null = null;
function attemptKeyFor(request: CreateOrderRequest): string {
  const body = JSON.stringify(request);
  if (attempt?.body !== body) attempt = { body, key: `${Date.now()}-${Math.random().toString(36).slice(2)}` };
  return attempt.key;
}

export const placeOrder = createAsyncThunk<
  CreateOrderResponse,
  /** `source` = where the order's items came from: the cart, or a product page's "ซื้อเลย". */
  { request: CreateOrderRequest; source: 'cart' | 'buy-now' },
  { state: { order: OrderState }; rejectValue: string }
>(
  'order/place',
  async ({ request, source }, { dispatch, rejectWithValue }) => {
    try {
      const order = await createOrder(request, attemptKeyFor(request));
      attempt = null;
      // Only once the backend has actually accepted the order: empty what was bought from. A buy-now
      // order leaves the cart exactly as it was.
      dispatch(source === 'cart' ? removeOrdered(request.items.map((item) => item.productId)) : clearBuyNow());
      return order;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
  {
    // One order at a time: a second "ชำระเงิน" while the first is in flight (double click) is dropped
    // before any request is sent — `pending` is set synchronously by the first call.
    condition: (_, { getState }) => getState().order.status !== 'loading',
  },
);

const orderSlice = createSlice({
  name: 'order',
  initialState,
  reducers: {
    resetOrder: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(placeOrder.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(placeOrder.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.lastOrder = action.payload;
      })
      .addCase(placeOrder.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload ?? 'สั่งซื้อไม่สำเร็จ กรุณาลองใหม่อีกครั้ง';
      });
  },
});

export const { resetOrder } = orderSlice.actions;
export default orderSlice.reducer;
