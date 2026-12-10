import { api } from '../lib/api'

export type CardBrand = 'visa' | 'mastercard' | 'jcb' | 'amex' | 'unknown'

export interface CustomerPaymentMethod {
  id: string
  brand: CardBrand
  last4: string
  holderName: string
  expMonth: number
  expYear: number
  bankName: string | null
  isDefault: boolean
}

const base = (customerId: string) => `/customers/${customerId}/payment-methods`

export const listCustomerPaymentMethods = (customerId: string): Promise<CustomerPaymentMethod[]> =>
  api.get(base(customerId)).then((res) => res.data)

export const setDefaultCustomerPaymentMethod = (customerId: string, id: string): Promise<CustomerPaymentMethod[]> =>
  api.put(`${base(customerId)}/${id}/default`).then((res) => res.data)

export const deleteCustomerPaymentMethod = (customerId: string, id: string): Promise<CustomerPaymentMethod[]> =>
  api.delete(`${base(customerId)}/${id}`).then((res) => res.data)
