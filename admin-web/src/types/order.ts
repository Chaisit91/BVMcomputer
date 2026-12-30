export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded'
export type OrderSource = 'cart' | 'build' | 'upgrade'
export type OrderStatus = 'pending' | 'preparing' | 'shipping' | 'completed' | 'cancelled'

export interface OrderLineItem {
  productId: string | null
  name: string
  category: string
  quantity: number
  unitPrice: number
}

export interface OrderTaxInvoice {
  payerType: 'individual' | 'company'
  name: string
  taxId: string
  phone: string
  addressLine: string
  subdistrict: string
  district: string
  province: string
  postalCode: string
}

export interface Order {
  id: string
  orderCode: string
  orderedAt: string
  customerName: string
  customerPhone: string
  shippingAddress: string
  postalCode: string
  province: string
  district: string
  subdistrict: string
  paymentMethod: string
  paymentStatus: PaymentStatus
  orderStatus: OrderStatus
  trackingNumber: string
  shippingNote: string
  updates: { id: string; at: string; description: string; location: string }[]
  /** Bought through the cart, or put together by staff from a build / upgrade request. */
  source: OrderSource
  /** Storefront page the customer bought from (a key of orderOriginLabels); empty when unknown. */
  placedFrom: string
  shippingFee: number
  discount: number
  /** Coupon the customer used at checkout; empty when none. */
  couponCode: string
  /** What the customer typed when asking for a tax invoice at checkout; null when they did not ask. */
  taxInvoice: OrderTaxInvoice | null
  paymentSlipFilename: string
  paymentSlipUploadedAt: string
  carrierName: string
  carrierPhone: string
  estimatedDeliveryBy: string
  trackingSteps: ('picked_up' | 'in_transit' | 'out_for_delivery' | 'delivered')[]
  items: OrderLineItem[]
}

export interface OrderSummary {
  pendingCount: number
  preparingCount: number
  shippingCount: number
  completedCount: number
  cancelledCount: number
  unpaidCount: number
}

type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'purple'

// Fulfillment state only — payment state lives in paymentStatusMeta below.
export const orderStatusMeta: Record<OrderStatus, { label: string; variant: BadgeVariant; dot: string }> = {
  pending: { label: 'รอดำเนินการ', variant: 'warning', dot: 'bg-amber-500' },
  preparing: { label: 'กำลังเตรียมสินค้า', variant: 'warning', dot: 'bg-orange-500' },
  shipping: { label: 'กำลังจัดส่ง', variant: 'purple', dot: 'bg-purple-500' },
  completed: { label: 'จัดส่งสำเร็จ', variant: 'success', dot: 'bg-emerald-500' },
  cancelled: { label: 'ยกเลิก', variant: 'danger', dot: 'bg-rose-500' },
}

export const paymentStatusMeta: Record<PaymentStatus, { label: string; variant: BadgeVariant }> = {
  pending: { label: 'รอชำระเงิน', variant: 'warning' },
  paid: { label: 'ชำระแล้ว', variant: 'success' },
  failed: { label: 'ชำระเงินไม่สำเร็จ', variant: 'danger' },
  refunded: { label: 'คืนเงินแล้ว', variant: 'info' },
}

/** Where on the storefront the customer pressed buy. */
export const orderOriginLabels: Record<string, string> = {
  build: 'หน้าจัดสเปคคอม',
  upgrade: 'หน้าอัปเกรดคอม',
  category: 'หน้าหมวดสินค้า',
  product: 'หน้ารายละเอียดสินค้า',
  search: 'หน้าค้นหา',
  home: 'หน้าแรก',
  other: 'หน้าอื่นๆ',
}

export const orderSourceMeta: Record<OrderSource, { label: string; badgeClass: string }> = {
  cart: { label: 'ลูกค้าซื้อเอง', badgeClass: 'bg-gray-100 text-gray-600' },
  build: { label: 'แอดมินจัดสเปคให้', badgeClass: 'bg-indigo-50 text-indigo-600' },
  upgrade: { label: 'แอดมินอัพเกรดให้', badgeClass: 'bg-indigo-50 text-indigo-600' },
}
