import { api, nullIfNotFound } from '../lib/api'
import type { CustomerFormValues } from '../schemas/customer.schema'
import type { Customer, CustomerOrder, CustomerStatus } from '../types/customer'

// findMany doesn't include orders (list page has no use for them); findById
// does, nested as Order -> OrderLineItem. unitPrice is a Decimal, serialized
// as a string, and there's no precomputed order total — sum it from items.
function mapOrderFromApi(raw: any): CustomerOrder {
  const items = (raw.items ?? []).map((item: any) => ({
    name: item.name,
    quantity: item.quantity,
    price: Number(item.unitPrice),
  }))
  return {
    id: raw.id,
    orderCode: raw.orderCode,
    orderedAt: raw.orderedAt,
    // Same figure as the orders list: items + shipping − discount.
    totalAmount:
      items.reduce((sum: number, item: { quantity: number; price: number }) => sum + item.quantity * item.price, 0) +
      Number(raw.shippingFee ?? 0) -
      Number(raw.discount ?? 0),
    status: raw.status,
    items,
  }
}

function mapCustomerFromApi(raw: any): Customer {
  return {
    id: raw.id,
    customerCode: raw.customerCode,
    fullName: raw.fullName,
    username: raw.username,
    email: raw.email,
    phone: raw.phone,
    registeredAt: raw.registeredAt,
    lastActiveAt: raw.lastActiveAt,
    status: raw.status,
    note: raw.note,
    recentOrders: (raw.orders ?? []).map(mapOrderFromApi),
  }
}

export function getCustomers(): Promise<Customer[]> {
  return api.get('/customers').then((res) => res.data.map(mapCustomerFromApi))
}

export function getCustomerDetail(id: string): Promise<Customer | null> {
  return api
    .get(`/customers/${id}`)
    .then((res) => mapCustomerFromApi(res.data))
    .catch(nullIfNotFound)
}

/** Sends only what was changed on screen: a form left open must not lift someone else's suspension. */
export function saveCustomer(id: string, data: CustomerFormValues, changed: Partial<Record<keyof CustomerFormValues, unknown>>): Promise<void> {
  const edited = Object.fromEntries(Object.entries(data).filter(([key]) => changed[key as keyof CustomerFormValues]))
  return api.put(`/customers/${id}`, edited).then(() => undefined)
}

export function createCustomer(data: CustomerFormValues): Promise<{ id: string }> {
  return api.post('/customers', data).then((res) => ({ id: res.data.id }))
}

export function updateCustomerStatus(id: string, status: CustomerStatus): Promise<void> {
  return api.put(`/customers/${id}`, { status }).then(() => undefined)
}
