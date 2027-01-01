import { api, nullIfNotFound } from '../lib/api'
import type { OrderFormValues } from '../schemas/order.schema'
import type { Order, OrderLineItem } from '../types/order'

// Backend keeps items nested (OrderLineItem[] relation) and the fulfillment
// field is named `status` in Prisma — map both to the frontend's flatter,
// renamed shape. unitPrice comes back as a Decimal, serialized as a string.
function mapOrderFromApi(raw: any): Order {
  return {
    id: raw.id,
    orderCode: raw.orderCode,
    orderedAt: raw.orderedAt,
    customerName: raw.customerName,
    customerPhone: raw.customerPhone,
    shippingAddress: raw.shippingAddress,
    postalCode: raw.postalCode,
    province: raw.province,
    district: raw.district,
    subdistrict: raw.subdistrict,
    paymentMethod: raw.paymentMethod,
    paymentStatus: raw.paymentStatus,
    orderStatus: raw.status,
    trackingNumber: raw.trackingNumber ?? '',
    shippingNote: raw.shippingNote ?? '',
    placedFrom: raw.placedFrom ?? '',
    source: raw.customBuild ? 'build' : raw.computerUpgrade ? 'upgrade' : 'cart',
    shippingFee: Number(raw.shippingFee ?? 0),
    discount: Number(raw.discount ?? 0),
    couponCode: raw.couponCode ?? '',
    taxInvoice: raw.taxInvoice ?? null,
    paymentSlipFilename: raw.paymentSlipFilename ?? '',
    paymentSlipUploadedAt: raw.paymentSlipUploadedAt ?? '',
    carrierName: raw.carrierName ?? '',
    carrierPhone: raw.carrierPhone ?? '',
    estimatedDeliveryBy: raw.estimatedDeliveryBy ? raw.estimatedDeliveryBy.split('T')[0] : '',
    trackingSteps: (raw.trackingEvents ?? []).map((e: any) => e.step),
    updates: [...(raw.trackingUpdates ?? [])].sort((a: any, b: any) => b.at.localeCompare(a.at)),
    items: (raw.items ?? []).map(
      (item: any): OrderLineItem => ({
        productId: item.productId ?? null,
        name: item.name,
        category: item.category,
        quantity: item.quantity,
        unitPrice: Number(item.unitPrice),
      }),
    ),
  }
}

/** What the customer actually pays, i.e. the amount a transfer slip must show. */
export function getOrderTotal(order: Pick<Order, 'items' | 'shippingFee' | 'discount'>): number {
  return order.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0) + order.shippingFee - order.discount
}

export function getOrders(): Promise<Order[]> {
  return api.get('/orders').then((res) => res.data.map(mapOrderFromApi))
}

export function getOrderDetail(id: string): Promise<Order | null> {
  return api
    .get(`/orders/${id}`)
    .then((res) => mapOrderFromApi(res.data))
    .catch(nullIfNotFound)
}

export function addOrderUpdate(id: string, description: string, location: string): Promise<Order['updates'][number]> {
  return api.post(`/orders/${id}/updates`, { description, location }).then((res) => res.data)
}

export function deleteOrderUpdate(id: string, updateId: string): Promise<void> {
  return api.delete(`/orders/${id}/updates/${updateId}`).then(() => undefined)
}

/** Cancels the order; the backend returns the stock it took when the order was placed. */
export function cancelOrder(id: string): Promise<void> {
  return api.put(`/orders/${id}`, { status: 'cancelled' }).then(() => undefined)
}

export function saveOrder(id: string, data: OrderFormValues & { items: OrderLineItem[] }): Promise<void> {
  const { orderStatus, items, ...rest } = data
  return api.put(`/orders/${id}`, { ...rest, status: orderStatus, items }).then(() => undefined)
}
