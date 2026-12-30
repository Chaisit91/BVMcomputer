import { api, nullIfNotFound } from '../lib/api'
import { toPromoPriceField } from '../lib/promoPrice'
import type { LiquidCoolerFormValues } from '../schemas/liquid-cooler.schema'
import type { LiquidCooler } from '../types/liquid-cooler'

// Prisma's Decimal fields (sellingPrice/costPrice) serialize to JSON as
// strings, not numbers — coerce here so arithmetic/sorting/toLocaleString
// downstream isn't silently operating on strings.
function fromApi(row: any): LiquidCooler {
  return { ...row, sellingPrice: Number(row.sellingPrice), costPrice: row.costPrice == null ? null : Number(row.costPrice), promoPrice: row.promoPrice == null ? null : Number(row.promoPrice) }
}

// A promo is just a non-null promoPrice on the backend; the form has an explicit toggle + number.
function toApiBody(data: LiquidCoolerFormValues) {
  const { promoEnabled, promoPrice, ...rest } = data
  return { ...rest, promoPrice: toPromoPriceField(promoEnabled, promoPrice) }
}

export function getLiquidCoolers(): Promise<LiquidCooler[]> {
  return api.get<LiquidCooler[]>('/liquid-coolers').then((res) => res.data.map(fromApi))
}

export function getLiquidCoolerDetail(id: string): Promise<LiquidCooler | null> {
  return api
    .get<LiquidCooler>(`/liquid-coolers/${id}`)
    .then((res) => fromApi(res.data))
    .catch(nullIfNotFound)
}

export function saveLiquidCooler(id: string, data: LiquidCoolerFormValues): Promise<void> {
  return api.put(`/liquid-coolers/${id}`, toApiBody(data)).then(() => undefined)
}

export function createLiquidCooler(data: LiquidCoolerFormValues): Promise<{ id: string }> {
  return api.post<LiquidCooler>('/liquid-coolers', toApiBody(data)).then((res) => ({ id: res.data.id }))
}

export function deleteLiquidCooler(id: string): Promise<void> {
  return api.delete(`/liquid-coolers/${id}`).then(() => undefined)
}
