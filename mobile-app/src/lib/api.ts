import { API_BASE } from './config';
import type {
  AdvisorAnswer,
  AdvisorMessage,
  AdvisorSlot,
  Article,
  ArticleDetail,
  AuthUser,
  Banner,
  BuildCheck,
  Category,
  CartCheck,
  ChatMessage,
  CouponResult,
  CreateOrderResponse,
  OrderDetail,
  OrderPaymentInfo,
  OrderSummary,
  PaymentMethodId,
  ProductDetail,
  ProductSummary,
  SavedAddress,
  ServiceRequest,
  ShippingAddress,
  ShippingMethodId,
  OrderStatus,
  SpecialDeal,
  SupportStatus,
  TaxAddress,
  TaxInvoice,
  UpgradeAnalysis,
  UpgradeSelection,
  UpgradeSet,
  UserProfile,
  WishlistEntry,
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

/** `status` merges pending and preparing; `stage` is the exact step. Same swap as the storefront. */
const withStage = <T extends OrderSummary>({ stage, ...order }: T & { stage?: OrderStatus }): T =>
  ({ ...order, status: stage ?? order.status }) as unknown as T;

const partIds = (selection: UpgradeSelection) =>
  Object.fromEntries(Object.entries(selection).map(([slot, part]) => [slot, { productId: part.productId }]));

export interface UpgradeRequest {
  currentSpec: UpgradeSelection;
  budget: string;
  usage: string;
}

const json = (body: unknown) => JSON.stringify(body);

export type AddressBook = 'addresses' | 'tax-addresses';
export interface UploadFile {
  uri: string;
  name: string;
  type: string;
}
function formWith(field: string, files: UploadFile[], values: Record<string, string> = {}) {
  const form = new FormData();
  for (const [key, value] of Object.entries(values)) form.append(key, value);
  // React Native's FormData takes a { uri, name, type } file descriptor.
  for (const file of files) form.append(field, file as unknown as Blob);
  return form;
}

export const api = {
  categories: () => request<Category[]>('/categories'),
  products: (category: string) => request<ProductSummary[]>(`/products?category=${encodeURIComponent(category)}`),
  product: (category: string, id: string) =>
    request<ProductDetail>(`/products/${encodeURIComponent(category)}/${encodeURIComponent(id)}`),
  popular: () => request<ProductSummary[]>('/products/popular'),
  bestSellers: () => request<ProductSummary[]>('/products/best-sellers'),
  newArrivals: () => request<ProductSummary[]>('/products/new-arrivals'),
  recommendedPcSets: () => request<ProductSummary[]>('/products/recommended-pc-sets'),
  specialDeals: () => request<SpecialDeal[]>('/deals/special'),
  banners: (type: string) => request<Banner[]>(`/banners?type=${encodeURIComponent(type)}`),
  articles: () => request<Article[]>('/articles'),
  article: (slug: string) => request<ArticleDetail>(`/articles/${encodeURIComponent(slug)}`),
  articleViewed: (slug: string) => request<unknown>(`/articles/${encodeURIComponent(slug)}/view`, { method: 'POST' }),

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

  logout: () => request<unknown>('/auth/logout', { method: 'POST', timeoutMs: 5_000 }),
  resendVerification: () => request<unknown>('/auth/resend-verification', { method: 'POST' }),

  cartCheck: (ids: string[]) => request<CartCheck[]>('/products/cart-check', { method: 'POST', body: json({ ids }) }),

  /** `attemptKey` stays the same when the same order is sent again, so a retry can't create a second one. */
  createOrder: (body: {
    items: { productId: string; category: string; quantity: number; unitPrice: number }[];
    shippingAddress: ShippingAddress;
    shippingMethod: ShippingMethodId;
    paymentMethod: PaymentMethodId;
    saveAddress: boolean;
    couponCode?: string;
    taxInvoice?: TaxInvoice;
  }, attemptKey: string) =>
    request<CreateOrderResponse>('/orders', { method: 'POST', body: json(body), headers: { 'Idempotency-Key': attemptKey }, timeoutMs: 30_000 }),
  validateCoupon: (code: string, subtotal: number) =>
    request<CouponResult>('/coupons/validate', { method: 'POST', body: json({ code, subtotal }) }),
  addresses: () => request<SavedAddress[]>('/account/addresses'),
  taxAddresses: () => request<TaxAddress[]>('/account/tax-addresses'),
  /** Both address books work alike; every change answers with the whole list. */
  saveAddress: (book: AddressBook, body: object, id?: string) =>
    request<unknown>(`/account/${book}${id ? `/${encodeURIComponent(id)}` : ''}`, { method: id ? 'PUT' : 'POST', body: json(body) }),
  defaultAddress: (book: AddressBook, id: string) => request<unknown>(`/account/${book}/${encodeURIComponent(id)}/default`, { method: 'PUT' }),
  removeAddress: (book: AddressBook, id: string) => request<unknown>(`/account/${book}/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  profile: () => request<UserProfile>('/account/profile'),
  updateProfile: (body: object) => request<UserProfile>('/account/profile', { method: 'PUT', body: json(body) }),
  uploadAvatar: (file: UploadFile) => request<{ avatarUrl: string }>('/account/profile/avatar', { method: 'POST', body: formWith('avatar', [file]), timeoutMs: 60_000 }),

  wishlist: () => request<WishlistEntry[]>('/wishlist'),
  addWish: (category: string, productId: string) => request<WishlistEntry>('/wishlist', { method: 'POST', body: json({ category, productId }) }),
  removeWish: (category: string, productId: string) =>
    request<unknown>(`/wishlist/${encodeURIComponent(category)}/${encodeURIComponent(productId)}`, { method: 'DELETE' }),

  supportStatus: () => request<SupportStatus>('/support/status'),
  openConversation: () => request<{ id: string }>('/support/conversations', { method: 'POST', body: json({}) }),
  chatMessages: (id: string, after?: string) =>
    request<ChatMessage[]>(`/support/conversations/${encodeURIComponent(id)}/messages${after ? `?after=${encodeURIComponent(after)}` : ''}`),
  sendChat: (id: string, text: string, file?: UploadFile) =>
    request<ChatMessage>(`/support/conversations/${encodeURIComponent(id)}/messages`, {
      method: 'POST',
      body: file ? formWith('files', [file], text ? { text } : {}) : json({ text }),
      timeoutMs: file ? 60_000 : 20_000,
    }),
  orders: () => request<OrderSummary[]>('/account/orders').then((list) => list.map((o) => withStage(o))),
  order: (id: string) => request<OrderDetail>(`/account/orders/${encodeURIComponent(id)}`).then((o) => withStage(o)),
  cancelOrder: (id: string) => request<unknown>(`/account/orders/${encodeURIComponent(id)}/cancel`, { method: 'POST' }),
  serviceRequests: () => request<ServiceRequest[]>('/account/service-requests'),
  cancelServiceRequest: (id: string) =>
    request<unknown>(`/account/service-requests/${encodeURIComponent(id)}/cancel`, { method: 'POST' }),
  payment: (orderId: string) => request<OrderPaymentInfo>(`/account/orders/${encodeURIComponent(orderId)}/payment`),
  uploadSlip: (orderId: string, file: UploadFile) =>
    request<OrderPaymentInfo>(`/account/orders/${encodeURIComponent(orderId)}/slip`, { method: 'POST', body: formWith('slip', [file]), timeoutMs: 60_000 }),

  // One OpenAI call per message — the backend can take a while to answer.
  advisor: (messages: AdvisorMessage[]) =>
    request<AdvisorAnswer>('/build/advisor', { method: 'POST', body: json({ messages }), timeoutMs: 120_000 }),

  /** The shop's fit rules for every option of one slot, against the other parts (product ids by slot). */
  buildCompatibility: (selected: Record<string, string>, category: AdvisorSlot) =>
    request<{ build: BuildCheck; options: Record<string, { status: string; reason?: string }> }>('/build/compatibility', {
      method: 'POST',
      body: json({ selected, category }),
    }),

  // One AI call each: sets can take over a minute, the analysis up to about 75 s.
  upgradeSets: (r: UpgradeRequest) =>
    request<{ sets: UpgradeSet[]; budget: number | null }>('/upgrade/sets', {
      method: 'POST',
      body: json({ ...r, currentSpec: partIds(r.currentSpec), unknownParts: [] }),
      timeoutMs: 120_000,
    }),
  upgradeAnalyze: (r: UpgradeRequest & { upgrades: UpgradeSelection }) =>
    request<UpgradeAnalysis>('/upgrade/analyze', {
      method: 'POST',
      body: json({ ...r, currentSpec: partIds(r.currentSpec), upgrades: partIds(r.upgrades), unknownParts: [] }),
      timeoutMs: 120_000,
    }),
};
