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
  inStock: boolean;
  imageUrl?: string | null;
  soldCount?: number;
  /** Present on search results only. */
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

export type OrderStatus = 'to_ship' | 'shipping' | 'delivered' | 'cancelled';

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
}

export interface OrderDetail extends OrderSummary {
  subtotal: number;
  shippingFee: number;
  discount: number;
  carrier: { name: string; phone: string | null } | null;
  trackingNumber: string | null;
  shippingAddress: { recipientName: string; phone: string; address: string } | null;
  paymentMethod?: string;
  paymentStatus?: PaymentStatus;
  /** 'pending' | 'preparing' | 'shipping' | 'delivered' | 'cancelled' (`status` merges the first two). */
  stage?: string;
  slipSent?: boolean;
  shippingNote?: string;
  trackingUpdates?: { at: string; description: string; location: string | null }[];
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
