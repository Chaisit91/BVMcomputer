import { api } from '../lib/api'

export interface CustomerAddress {
  id: string
  recipientName: string
  phone: string
  addressLine: string
  subdistrict: string
  district: string
  province: string
  postalCode: string
  isDefault: boolean
}

export type CustomerAddressInput = Omit<CustomerAddress, 'id'>

const base = (customerId: string) => `/customers/${customerId}/addresses`

export const listCustomerAddresses = (customerId: string): Promise<CustomerAddress[]> =>
  api.get(base(customerId)).then((res) => res.data)

export const createCustomerAddress = (customerId: string, input: CustomerAddressInput): Promise<CustomerAddress[]> =>
  api.post(base(customerId), input).then((res) => res.data)

export const updateCustomerAddress = (customerId: string, id: string, input: CustomerAddressInput): Promise<CustomerAddress[]> =>
  api.put(`${base(customerId)}/${id}`, input).then((res) => res.data)

export const setDefaultCustomerAddress = (customerId: string, id: string): Promise<CustomerAddress[]> =>
  api.put(`${base(customerId)}/${id}/default`).then((res) => res.data)

export const deleteCustomerAddress = (customerId: string, id: string): Promise<CustomerAddress[]> =>
  api.delete(`${base(customerId)}/${id}`).then((res) => res.data)
