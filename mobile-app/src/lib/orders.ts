import { ORDER_STATUS_LABEL } from './format';
import type { OrderStatus, OrderStatusGroup, OrderSummary, OrderTrackingStep } from './types';

// The same rules and wording as the storefront (frontendweb/src/components/account/orderFormat.ts).

/** The customer still has to transfer the money, or staff haven't confirmed the slip yet. */
export const awaitsPayment = (o: OrderSummary): boolean =>
  (o.paymentMethod === 'qr' || o.paymentMethod === 'bank') && o.paymentStatus === 'pending' && o.status !== 'cancelled';

/** Nothing paid, no slip waiting, not being packed. The backend decides for real. */
export const canCancelOrder = (o: OrderSummary): boolean => o.status === 'pending' && o.paymentStatus === 'pending' && !o.slipSent;

export const statusGroup = (s: OrderStatus): OrderStatusGroup => (s === 'pending' || s === 'preparing' ? 'to_ship' : s);

export const ORDER_TABS: { key: OrderStatusGroup | 'all'; label: string }[] = [
  { key: 'all', label: 'ทั้งหมด' },
  { key: 'to_ship', label: 'ที่ต้องจัดส่ง' },
  { key: 'shipping', label: 'กำลังนำส่ง' },
  { key: 'delivered', label: 'จัดส่งสำเร็จ' },
  { key: 'cancelled', label: 'ยกเลิกแล้ว' },
];

const TONES: Record<OrderStatus, { bg: string; text: string }> = {
  pending: { bg: '#fffbeb', text: '#b45309' },
  preparing: { bg: '#fff7ed', text: '#c2410c' },
  shipping: { bg: '#eff6ff', text: '#2563eb' },
  delivered: { bg: '#ecfdf5', text: '#047857' },
  cancelled: { bg: '#f1f5f9', text: '#475569' },
};

/** Before anything ships, paying is what the customer has to know about, so it comes first. */
export function orderBadge(o: OrderSummary): { label: string; bg: string; text: string } {
  if ((o.status === 'pending' || o.status === 'preparing') && awaitsPayment(o)) {
    return o.slipSent ? { label: 'รอตรวจสลิป', bg: '#fffbeb', text: '#b45309' } : { label: 'รอชำระเงิน', bg: '#fef2f2', text: '#e2001a' };
  }
  return { label: ORDER_STATUS_LABEL[o.status] ?? o.status, ...(TONES[o.status] ?? TONES.pending) };
}

export const TRACKING_STEPS: { step: OrderTrackingStep; label: string }[] = [
  { step: 'picked_up', label: 'รับเข้าระบบ' },
  { step: 'in_transit', label: 'กำลังขนส่ง' },
  { step: 'out_for_delivery', label: 'กำลังนำส่ง' },
  { step: 'delivered', label: 'จัดส่งสำเร็จ' },
];
