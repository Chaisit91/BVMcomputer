const baht = new Intl.NumberFormat('th-TH', { maximumFractionDigits: 2 });

export function formatBaht(amount: number): string {
  return `฿${baht.format(amount)}`;
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
}

export const ORDER_STATUS_LABEL: Record<string, string> = {
  to_ship: 'รอจัดส่ง',
  shipping: 'กำลังจัดส่ง',
  delivered: 'จัดส่งแล้ว',
  cancelled: 'ยกเลิกแล้ว',
};

export const PAYMENT_STATUS_LABEL: Record<string, string> = {
  pending: 'รอชำระเงิน',
  paid: 'ชำระแล้ว',
  failed: 'ชำระไม่สำเร็จ',
  refunded: 'คืนเงินแล้ว',
};
