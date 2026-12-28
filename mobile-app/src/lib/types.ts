/** Shapes returned by Backend-web's /api/public routes (same as frontendweb/src/types/api.ts). */

export interface Category {
  id: string;
  name: string;
  slug: string;
  icon: string;
}

/** One row of GET /products?category=… — every category adds its own spec fields. */
export interface ProductSummary {
  id: string;
  name: string;
  brand: string;
  price: number;
  /** Missing on the homepage lists, which only hold products that can be bought. */
  inStock?: boolean;
  /** Price before the discount, when the product is on sale. */
  originalPrice?: number;
  imageUrl?: string | null;
  soldCount?: number;
  /** Present on search results and the homepage lists. */
  categorySlug?: string;
  [spec: string]: unknown;
}

export interface ProductDetail extends ProductSummary {
  specSheet?: { label: string; value: string }[];
  imageUrls?: string[];
}

export interface AuthUser {
  id: string;
  email: string;
  name?: string;
}

export interface CartItem {
  productId: string;
  category: string;
  name: string;
  price: number;
  imageUrl?: string | null;
  quantity: number;
}

export type ShippingMethodId = 'standard' | 'express';
export type PaymentMethodId = 'qr' | 'cod';

export interface ShippingAddress {
  fullName: string;
  phone: string;
  address: string;
  province: string;
  district: string;
  subdistrict: string;
  postalCode: string;
}

/** A saved shipping address (GET /account/addresses). */
export interface SavedAddress {
  id: string;
  recipientName: string;
  phone: string;
  addressLine: string;
  subdistrict: string;
  district: string;
  province: string;
  postalCode: string;
  isDefault: boolean;
}

export interface CreateOrderResponse {
  orderId: string;
  orderNumber?: string;
  status: 'pending' | 'paid';
  total: number;
  paymentMethod?: string;
}

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';

export interface OrderPaymentInfo {
  orderId: string;
  orderNumber: string;
  amount: number;
  paymentMethod: string;
  paymentStatus: PaymentStatus;
  cancelled: boolean;
  promptpay: { payload: string; accountName: string; accountId: string } | null;
  slip: { url: string; uploadedAt: string | null } | null;
}

/** The API's exact order step (its `stage` field; `status` merges pending and preparing). */
export type OrderStatus = 'pending' | 'preparing' | 'shipping' | 'delivered' | 'cancelled';
/** Tabs on "คำสั่งซื้อของฉัน": pending and preparing share one. */
export type OrderStatusGroup = 'to_ship' | 'shipping' | 'delivered' | 'cancelled';

export interface OrderItem {
  name: string;
  quantity: number;
  unitPrice: number;
  imageUrl?: string;
}

export interface OrderSummary {
  id: string;
  orderNumber: string;
  placedAt: string;
  status: OrderStatus;
  items: OrderItem[];
  total: number;
  paymentMethod?: string;
  paymentStatus?: PaymentStatus;
  /** A transfer slip was uploaded and is waiting for staff to check it. */
  slipSent?: boolean;
  /** Staff put this order together from the customer's build / upgrade request. */
  source?: 'build' | 'upgrade';
}

export type OrderTrackingStep = 'picked_up' | 'in_transit' | 'out_for_delivery' | 'delivered';

export interface OrderDetail extends OrderSummary {
  subtotal: number;
  shippingFee: number;
  discount: number;
  carrier: { name: string; phone: string | null } | null;
  trackingNumber: string | null;
  /** Staff's note for this delivery; empty when there is none. */
  shippingNote?: string;
  trackingEvents?: { step: OrderTrackingStep; at: string }[];
  trackingUpdates?: { at: string; description: string; location?: string | null }[];
  estimatedDeliveryBy?: string | null;
  shippingAddress: { recipientName: string; phone: string; address: string } | null;
}

/** A custom build or upgrade that staff are putting together (GET /account/service-requests). */
export interface ServiceRequest {
  id: string;
  type: 'build' | 'upgrade';
  reference: string;
  request: string;
  createdAt: string;
  status: 'pending' | 'in_progress' | 'done' | 'cancelled';
  items: { slot: string; oldItem: string | null; product: { id: string; name: string; price: number; imageUrl?: string } | null }[];
  total: number;
  order: { id: string; orderNumber: string } | null;
}

/** Admin-managed banner (GET /banners?type=…). */
export interface Banner {
  id: string;
  title: string;
  tag: string;
  subtitle?: string;
  linkLabel?: string;
  /** A storefront path such as /category/gpu; empty when the banner links nowhere. */
  href: string;
  imageUrl?: string | null;
}

export interface SpecialDeal {
  id: string;
  name: string;
  price: number;
  originalPrice: number;
  discountPercent: number;
  categorySlug?: string;
  stockLeft: number;
  soldPercent: number;
  /** Seconds left when the list was loaded; null when the deal has no end time. */
  endsInSeconds: number | null;
  image?: string;
}

export interface Article {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  category?: string;
  date: string;
  views: number;
  imageUrl?: string | null;
}
export interface ArticleDetail extends Article {
  /** HTML written in the admin editor. */
  content: string;
}

export interface CouponResult {
  valid: boolean;
  discount: number;
  message?: string;
}

/** The build advisor's builder slots (Backend-web SHOP_PART_CATEGORIES). */
export type AdvisorSlot = 'cpu' | 'motherboard' | 'gpu' | 'ram' | 'storage' | 'psu' | 'case' | 'cooling';

export interface AdvisorMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AdvisorAnswer {
  reply: string;
  proposal: {
    usage: string;
    budget: number | null;
    skip: AdvisorSlot[];
    picks: Record<AdvisorSlot, string[]>;
  } | null;
}

/** PC upgrade planner (/upgrade/sets and /upgrade/analyze); slots are the advisor's. */
export interface UpgradePart {
  productId: string;
  name: string;
  price: number;
  image?: string | null;
}
export type UpgradeSelection = Partial<Record<AdvisorSlot, UpgradePart>>;

export interface UpgradeSet {
  id: string;
  name: string;
  summary: string;
  total: number;
  items: { category: AdvisorSlot; product: UpgradePart; reason: string }[];
}

/** The shop's rules on the parts picked so far (`build` of POST /build/compatibility). */
export interface BuildCheck {
  status: 'pass' | 'fail' | 'unknown' | 'empty';
  issues: { id: string; status: 'incompatible' | 'warning'; title: string; detail: string; fix?: string }[];
}

export interface UpgradeAnalysis {
  source: 'ai' | 'rules';
  budget?: number | null;
  score: number;
  maxScore: number;
  insight: string;
  checks: { id: string; title: string; detail: string; status: 'compatible' | 'warning' | 'incompatible'; fix?: string }[];
  recommendations: { category: AdvisorSlot; tier: 'primary' | 'sequential' | 'skip'; product: UpgradePart; label: string; reasons: string[] }[];
}
