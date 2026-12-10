import { api } from '../lib/api'

export type TaxPayerType = 'individual' | 'company'

export interface CustomerTaxAddress {
  id: string
  payerType: TaxPayerType
  name: string
  taxId: string
  phone: string
  addressLine: string
  subdistrict: string
  district: string
  province: string
  postalCode: string
  isDefault: boolean
}

export type CustomerTaxAddressInput = Omit<CustomerTaxAddress, 'id'>

const base = (customerId: string) => `/customers/${customerId}/tax-addresses`

export const listCustomerTaxAddresses = (customerId: string): Promise<CustomerTaxAddress[]> =>
  api.get(base(customerId)).then((res) => res.data)

export const createCustomerTaxAddress = (customerId: string, input: CustomerTaxAddressInput): Promise<CustomerTaxAddress[]> =>
  api.post(base(customerId), input).then((res) => res.data)

export const updateCustomerTaxAddress = (
  customerId: string,
  id: string,
  input: CustomerTaxAddressInput,
): Promise<CustomerTaxAddress[]> => api.put(`${base(customerId)}/${id}`, input).then((res) => res.data)

export const setDefaultCustomerTaxAddress = (customerId: string, id: string): Promise<CustomerTaxAddress[]> =>
  api.put(`${base(customerId)}/${id}/default`).then((res) => res.data)

export const deleteCustomerTaxAddress = (customerId: string, id: string): Promise<CustomerTaxAddress[]> =>
  api.delete(`${base(customerId)}/${id}`).then((res) => res.data)
