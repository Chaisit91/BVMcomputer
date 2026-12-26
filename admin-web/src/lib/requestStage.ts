import type { OrderStatus, PaymentStatus } from '../types/order'

/** The order a build / upgrade request became, as far as these lists need it. */
export interface RequestOrder {
  id: string
  status: OrderStatus
  paymentStatus: PaymentStatus
  paymentMethod: string
  slipSent: boolean
}

export type RequestStage = 'pick' | 'create_order' | 'awaiting_payment' | 'check_slip' | 'to_ship' | 'cod_to_ship' | 'shipping' | 'delivered' | 'cancelled'

export const requestStageMeta: Record<RequestStage, { label: string; badgeClass: string }> = {
  pick: { label: 'ต้องเลือกสินค้าให้ลูกค้า', badgeClass: 'bg-rose-50 text-rose-600' },
  create_order: { label: 'ต้องสร้างคำสั่งซื้อ', badgeClass: 'bg-rose-50 text-rose-600' },
  awaiting_payment: { label: 'รอลูกค้าชำระเงิน', badgeClass: 'bg-amber-50 text-amber-600' },
  check_slip: { label: 'ลูกค้าส่งสลิปแล้ว ต้องตรวจ', badgeClass: 'bg-rose-50 text-rose-600' },
  to_ship: { label: 'ชำระแล้ว รอจัดส่ง', badgeClass: 'bg-blue-50 text-blue-600' },
  cod_to_ship: { label: 'เก็บเงินปลายทาง รอจัดส่ง', badgeClass: 'bg-blue-50 text-blue-600' },
  shipping: { label: 'กำลังจัดส่ง', badgeClass: 'bg-purple-50 text-purple-600' },
  delivered: { label: 'จัดส่งสำเร็จ', badgeClass: 'bg-emerald-50 text-emerald-600' },
  cancelled: { label: 'ยกเลิก', badgeClass: 'bg-gray-100 text-gray-500' },
}

export type StageGroup = 'staff' | 'customer' | 'paid' | 'delivered' | 'cancelled'

export const stageGroupLabels: Record<StageGroup, string> = {
  staff: 'แอดมินต้องทำ',
  customer: 'รอลูกค้าชำระเงิน',
  paid: 'รอจัดส่ง / กำลังส่ง',
  delivered: 'จัดส่งสำเร็จ',
  cancelled: 'ยกเลิก',
}

export function getRequestStage(request: { cancelled: boolean; ready: boolean; order: RequestOrder | null }): RequestStage {
  const { order } = request
  if (!order) return request.cancelled ? 'cancelled' : request.ready ? 'create_order' : 'pick'
  if (order.status === 'cancelled') return 'cancelled'
  if (order.status === 'completed') return 'delivered'
  if (order.status === 'shipping') return 'shipping'
  if (order.paymentStatus === 'paid') return 'to_ship'
  if (order.paymentMethod === 'cod') return 'cod_to_ship'
  return order.slipSent ? 'check_slip' : 'awaiting_payment'
}

export function stageGroup(stage: RequestStage): StageGroup {
  if (stage === 'awaiting_payment') return 'customer'
  if (stage === 'to_ship' || stage === 'cod_to_ship' || stage === 'shipping') return 'paid'
  if (stage === 'delivered' || stage === 'cancelled') return stage
  return 'staff'
}
