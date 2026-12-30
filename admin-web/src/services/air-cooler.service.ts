import { api, nullIfNotFound } from '../lib/api'
import { toPromoPriceField } from '../lib/promoPrice'
import type { AirCoolerFormValues } from '../schemas/air-cooler.schema'
import type { AirCooler } from '../types/air-cooler'

// Prisma's Decimal fields (sellingPrice/costPrice) serialize to JSON as
// strings, not numbers — coerce here so arithmetic/sorting/toLocaleString
// downstream isn't silently operating on strings.
function fromApi(row: any): AirCooler {
  return { ...row, sellingPrice: Number(row.sellingPrice), costPrice: row.costPrice == null ? null : Number(row.costPrice), promoPrice: row.promoPrice == null ? null : Number(row.promoPrice) }
}

// A promo is just a non-null promoPrice on the backend; the form has an explicit toggle + number.
function toApiBody(data: AirCoolerFormValues) {
  const { promoEnabled, promoPrice, ...rest } = data
  return { ...rest, promoPrice: toPromoPriceField(promoEnabled, promoPrice) }
}

export function getAirCoolers(): Promise<AirCooler[]> {
  return api.get<AirCooler[]>('/air-coolers').then((res) => res.data.map(fromApi))
}

export function getAirCoolerDetail(id: string): Promise<AirCooler | null> {
  return api
    .get<AirCooler>(`/air-coolers/${id}`)
    .then((res) => fromApi(res.data))
    .catch(nullIfNotFound)
}

export function saveAirCooler(id: string, data: AirCoolerFormValues): Promise<void> {
  return api.put(`/air-coolers/${id}`, toApiBody(data)).then(() => undefined)
}

export function createAirCooler(data: AirCoolerFormValues): Promise<{ id: string }> {
  return api.post<AirCooler>('/air-coolers', toApiBody(data)).then((res) => ({ id: res.data.id }))
}

export function deleteAirCooler(id: string): Promise<void> {
  return api.delete(`/air-coolers/${id}`).then(() => undefined)
}
