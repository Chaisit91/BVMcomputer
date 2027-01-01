import { api, nullIfNotFound } from '../lib/api'
import { toPromoPriceField } from '../lib/promoPrice'
import type { MotherboardFormValues } from '../schemas/motherboard.schema'
import type { Motherboard } from '../types/motherboard'

// Prisma's Decimal fields (sellingPrice/costPrice) serialize to JSON as
// strings, not numbers — coerce here so arithmetic/sorting/toLocaleString
// downstream isn't silently operating on strings.
function fromApi(row: any): Motherboard {
  return { ...row, sellingPrice: Number(row.sellingPrice), costPrice: row.costPrice == null ? null : Number(row.costPrice), promoPrice: row.promoPrice == null ? null : Number(row.promoPrice) }
}

// A promo is just a non-null promoPrice on the backend; the form has an explicit toggle + number.
function toApiBody(data: MotherboardFormValues) {
  const { promoEnabled, promoPrice, ...rest } = data
  return { ...rest, promoPrice: toPromoPriceField(promoEnabled, promoPrice) }
}

export function getMotherboards(): Promise<Motherboard[]> {
  return api.get<Motherboard[]>('/motherboards').then((res) => res.data.map(fromApi))
}

export function getMotherboardDetail(id: string): Promise<Motherboard | null> {
  return api
    .get<Motherboard>(`/motherboards/${id}`)
    .then((res) => fromApi(res.data))
    .catch(nullIfNotFound)
}

export function saveMotherboard(id: string, data: MotherboardFormValues): Promise<void> {
  return api.put(`/motherboards/${id}`, toApiBody(data)).then(() => undefined)
}

export function createMotherboard(data: MotherboardFormValues): Promise<{ id: string }> {
  return api.post<Motherboard>('/motherboards', toApiBody(data)).then((res) => ({ id: res.data.id }))
}

export function deleteMotherboard(id: string): Promise<void> {
  return api.delete(`/motherboards/${id}`).then(() => undefined)
}
