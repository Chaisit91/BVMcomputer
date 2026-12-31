import { API_BASE } from './config';
import type {
  AdvisorAnswer,
  AdvisorMessage,
  AuthUser,
  Category,
  CreateOrderResponse,
  OrderDetail,
  OrderPaymentInfo,
  OrderSummary,
  PaymentMethodId,
  ProductDetail,
  ProductSummary,
  SavedAddress,
  ShippingAddress,
  ShippingMethodId,
} from './types';

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

/** Set by the auth provider; sent as "Authorization: Bearer" on every call. */
let sessionToken: string | null = null;
export function setSessionToken(token: string | null) {
  sessionToken = token;
}

/** Called when the backend says the session is no longer valid (401). */
let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

async function request<T>(path: string, init: RequestInit & { timeoutMs?: number } = {}): Promise<T> {
  const { timeoutMs = 20_000, headers, ...rest } = init;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const isForm = typeof FormData !== 'undefined' && rest.body instanceof FormData;

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...rest,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'X-Client': 'mobile',
        ...(isForm || !rest.body ? {} : { 'Content-Type': 'application/json' }),
        ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
        ...headers,
      },
    });
  } catch (err) {
    const aborted = err instanceof Error && err.name === 'AbortError';
    throw new ApiError(
      aborted ? 'เซิร์ฟเวอร์ตอบช้าเกินไป กรุณาลองใหม่' : 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่',
      0,
    );
  } finally {
    clearTimeout(timer);
  }

  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (!res.ok) {
    if (res.status === 401 && sessionToken) onUnauthorized?.();
    const body = data as { message?: unknown } | null;
    const message = typeof body?.message === 'string' && body.message ? body.message : `เกิดข้อผิดพลาด (${res.status})`;
    throw new ApiError(message, res.status);
  }
  return data as T;
}

const json = (body: unknown) => JSON.stringify(body);

export const api = {
  categories: () => request<Category[]>('/categories'),
  products: (category: string) => request<ProductSummary[]>(`/products?category=${encodeURIComponent(category)}`),
  product: (category: string, id: string) =>
    request<ProductDetail>(`/products/${encodeURIComponent(category)}/${encodeURIComponent(id)}`),
  search: (q: string) => request<ProductSummary[]>(`/products/search?q=${encodeURIComponent(q)}`),

  login: (email: string, password: string) =>
    request<{ user: AuthUser; token?: string }>('/auth/login', {
      method: 'POST',
      body: json({ email, password, remember: true }),
    }),
  register: (body: { name: string; email: string; phone: string; password: string }) =>
    request<{ user: AuthUser; token?: string }>('/auth/register', { method: 'POST', body: json(body) }),

  forgotPassword: (email: string) =>
    request<{ message: string }>('/auth/forgot-password', { method: 'POST', body: json({ email }) }),

  createOrder: (body: {
    items: { productId: string; category: string; quantity: number; unitPrice: number }[];
    shippingAddress: ShippingAddress;
    shippingMethod: ShippingMethodId;
    paymentMethod: PaymentMethodId;
    saveAddress: boolean;
  }, attemptKey: string) =>
    request<CreateOrderResponse>('/orders', { method: 'POST', body: json(body), headers: { 'Idempotency-Key': attemptKey }, timeoutMs: 30_000 }),
  addresses: () => request<SavedAddress[]>('/account/addresses'),
  orders: () => request<OrderSummary[]>('/account/orders'),
  order: (id: string) => request<OrderDetail>(`/account/orders/${encodeURIComponent(id)}`),
  cancelOrder: (id: string) => request<{ id: string; status: string }>(`/account/orders/${encodeURIComponent(id)}/cancel`, { method: 'POST' }),
  payment: (orderId: string) => request<OrderPaymentInfo>(`/account/orders/${encodeURIComponent(orderId)}/payment`),
  uploadSlip: (orderId: string, file: { uri: string; name: string; type: string }) => {
    const form = new FormData();
    // React Native's FormData takes a { uri, name, type } file descriptor.
    form.append('slip', file as unknown as Blob);
    return request<OrderPaymentInfo>(`/account/orders/${encodeURIComponent(orderId)}/slip`, {
      method: 'POST',
      body: form,
      timeoutMs: 60_000,
    });
  },

  // One OpenAI call per message — the backend can take a while to answer.
  advisor: (messages: AdvisorMessage[]) =>
    request<AdvisorAnswer>('/build/advisor', { method: 'POST', body: json({ messages }), timeoutMs: 120_000 }),
};
