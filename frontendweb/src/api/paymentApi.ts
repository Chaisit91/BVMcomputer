import { apiGet, apiPost } from './request';
import type { OrderPaymentInfo, OrderPaymentSlip } from '../types/api';

/** GET /account/orders/:id/payment — the amount, the PromptPay QR payload and where the slip stands. */
export function getOrderPayment(orderId: string): Promise<OrderPaymentInfo> {
  return apiGet<OrderPaymentInfo>(`/account/orders/${encodeURIComponent(orderId)}/payment`);
}

/** POST /account/orders/:id/slip — sends the transfer slip; an admin checks it and confirms the payment. */
export function uploadPaymentSlip(orderId: string, file: File): Promise<OrderPaymentSlip> {
  const form = new FormData();
  form.append('slip', file);
  return apiPost<OrderPaymentSlip>(`/account/orders/${encodeURIComponent(orderId)}/slip`, form, {
    // The shared client defaults to JSON, which makes axios flatten FormData into a JSON object and drop the
    // file. Multipart lets the browser send the file itself (axios fills in the boundary).
    headers: { 'Content-Type': 'multipart/form-data' },
    // Uploads take longer than the usual API timeout on a slow connection.
    timeout: 60_000,
  });
}
