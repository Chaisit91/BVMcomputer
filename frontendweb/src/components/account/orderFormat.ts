import type { OrderItem, OrderStatus, OrderSummary, OrderStatusGroup, OrderTrackingStep } from '../../types/api';

/** Order times are shown in Thai time whatever the visitor's clock says. */
const TIME_ZONE = 'Asia/Bangkok';

/** Date and time parts in Thai time, or null for an unreadable value. */
function thaiParts(value: string): { day: string; weekday: string; time: string } | null {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return {
    day: date.toLocaleDateString('th-TH-u-ca-gregory', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TIME_ZONE }),
    weekday: date.toLocaleDateString('th-TH', { weekday: 'long', timeZone: TIME_ZONE }),
    time: date.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TIME_ZONE }),
  };
}

/** "13 พ.ย. 2026 เวลา 14:32 น." */
export function formatOrderDateTime(value: string): string {
  const parts = thaiParts(value);
  return parts ? `${parts.day} เวลา ${parts.time} น.` : value;
}

/** "13 พ.ย. 2026" */
export const formatOrderDate = (value: string): string => thaiParts(value)?.day ?? value;

/** "14 พ.ย. 2026 | 09:30 น." — carrier update rows. */
export function formatUpdateTime(value: string): string {
  const parts = thaiParts(value);
  return parts ? `${parts.day} | ${parts.time} น.` : value;
}

/** "วันเสาร์ที่ 14 พ.ย. 2026" — staff pick a day, not a time, so none is promised. */
export function formatDeliveryEstimate(value: string): string {
  const parts = thaiParts(value);
  return parts ? `${parts.weekday}ที่ ${parts.day}` : value;
}

/** "วันศุกร์ที่ 14 พ.ย. 2026 เวลา 16:42 น." — when the parcel was actually delivered. */
export function formatDeliveredAt(value: string): string {
  const parts = thaiParts(value);
  return parts ? `${parts.weekday}ที่ ${parts.day} เวลา ${parts.time} น.` : value;
}

/** Carrier milestones as labelled on the tracking timeline. */
export const TRACKING_STEPS: { step: OrderTrackingStep; label: string; status: string }[] = [
  { step: 'picked_up', label: 'รับเข้าระบบ', status: 'รับพัสดุเข้าระบบแล้ว (Picked Up)' },
  { step: 'in_transit', label: 'กำลังขนส่ง', status: 'กำลังขนส่งพัสดุ (In Transit)' },
  { step: 'out_for_delivery', label: 'กำลังนำส่ง', status: 'กำลังนำส่งพัสดุ (Out for Delivery)' },
  { step: 'delivered', label: 'จัดส่งสำเร็จ', status: 'จัดส่งสำเร็จ (Delivered)' },
];

/** Index of the furthest milestone reached, -1 when the parcel hasn't been handed over yet. */
export const latestTrackingIndex = (reached: ReadonlySet<OrderTrackingStep>): number =>
  TRACKING_STEPS.reduce((last, { step }, index) => (reached.has(step) ? index : last), -1);

/** "890 บาท" */
export const formatBaht = (amount: number): string => `${amount.toLocaleString('th-TH')} บาท`;

/** "สินค้า A และสินค้าอื่นอีก 1 รายการ" for several lines, "สินค้า A x 1" for one. */
export function summarizeOrderItems(items: OrderItem[]): string {
  if (items.length === 0) return '';
  const [first, ...rest] = items;
  return rest.length > 0 ? `${first.name} และสินค้าอื่นอีก ${rest.length} รายการ` : `${first.name} x ${first.quantity}`;
}

/** Paid by transferring money first and sending a slip — both use the same PromptPay + slip page. */
export const paysBySlip = (method?: string): boolean => method === 'qr' || method === 'bank';

/** The customer still has to transfer the money (or staff haven't confirmed the slip yet). */
export const awaitsPayment = (order: Pick<OrderSummary, 'status' | 'paymentMethod' | 'paymentStatus'>): boolean =>
  paysBySlip(order.paymentMethod) && order.paymentStatus === 'pending' && order.status !== 'cancelled';

/** The customer can cancel it alone: nothing paid, no slip waiting, not being packed. The backend decides for real. */
export const canCancelOrder = (order: Pick<OrderSummary, 'status' | 'paymentStatus' | 'slipSent'>): boolean =>
  order.status === 'pending' && order.paymentStatus === 'pending' && !order.slipSent;

/** Which tab an order's exact status falls under — pending and preparing share one tab (the
 * distinction only matters for the badge label, not for filtering). */
export const statusGroup = (status: OrderStatus): OrderStatusGroup =>
  status === 'pending' || status === 'preparing' ? 'to_ship' : status;

/** Tab order and labels on "คำสั่งซื้อของฉัน" (after "ทั้งหมด"). */
export const ORDER_STATUS_TABS: { status: OrderStatusGroup; label: string }[] = [
  { status: 'to_ship', label: 'ที่ต้องจัดส่ง' },
  { status: 'shipping', label: 'กำลังนำส่ง' },
  { status: 'delivered', label: 'จัดส่งสำเร็จ' },
  { status: 'cancelled', label: 'ยกเลิกแล้ว' },
];

export const isOrderStatusGroup = (value: string | null): value is OrderStatusGroup =>
  ORDER_STATUS_TABS.some((tab) => tab.status === value);
