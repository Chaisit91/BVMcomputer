import type { IconType } from 'react-icons';
import { FiCheckCircle, FiClock, FiCreditCard, FiPackage, FiTruck, FiXCircle } from 'react-icons/fi';
import { cn } from '../../lib/cn';
import { awaitsPayment } from './orderFormat';
import type { OrderStatus, OrderSummary } from '../../types/api';

const statusStyles: Record<OrderStatus, { label: string; icon: IconType; className: string }> = {
  pending: { label: 'รอแอดมินตรวจสอบ', icon: FiClock, className: 'bg-amber-50 text-amber-700' },
  preparing: { label: 'กำลังเตรียมสินค้า', icon: FiPackage, className: 'bg-orange-50 text-orange-700' },
  shipping: { label: 'กำลังนำส่งพัสดุ', icon: FiTruck, className: 'bg-blue-50 text-blue-600' },
  delivered: { label: 'จัดส่งสำเร็จ', icon: FiCheckCircle, className: 'bg-emerald-50 text-emerald-700' },
  cancelled: { label: 'ยกเลิกแล้ว', icon: FiXCircle, className: 'bg-slate-100 text-slate-600' },
};

const unpaid = { label: 'รอชำระเงิน', icon: FiCreditCard, className: 'bg-red-50 text-brand' };
const slipSent = { label: 'รอตรวจสลิป', icon: FiClock, className: 'bg-amber-50 text-amber-700' };

/** Before anything ships, paying is what the customer has to know about, so it comes ahead of the order status. */
export function OrderStatusBadge({ order }: { order: OrderSummary }) {
  const beforeShipping = order.status === 'pending' || order.status === 'preparing';
  const style = beforeShipping && awaitsPayment(order) ? (order.slipSent ? slipSent : unpaid) : statusStyles[order.status];
  const { label, icon: Icon, className } = style;
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold', className)}>
      <Icon size={14} aria-hidden="true" />
      {label}
    </span>
  );
}
