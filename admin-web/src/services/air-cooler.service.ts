import { api } from '../lib/api'
import type { AirCoolerFormValues } from '../schemas/air-cooler.schema'
import type { AirCooler } from '../types/air-cooler'

// Prisma's Decimal fields (sellingPrice/costPrice) serialize to JSON as
// strings, not numbers — coerce here so arithmetic/sorting/toLocaleString
// downstream isn't silently operating on strings.
function fromApi(row: any): AirCooler {
  return { ...row, sellingPrice: Number(row.sellingPrice), costPrice: Number(row.costPrice) }
}

export function getAirCoolers(): Promise<AirCooler[]> {
  return api.get<AirCooler[]>('/air-coolers').then((res) => res.data.map(fromApi))
}

export function getAirCoolerDetail(id: string): Promise<AirCooler | null> {
  return api
    .get<AirCooler>(`/air-coolers/${id}`)
    .then((res) => fromApi(res.data))
    .catch(() => null)
}

export function saveAirCooler(id: string, data: AirCoolerFormValues): Promise<void> {
  return api.put(`/air-coolers/${id}`, data).then(() => undefined)
}

export function createAirCooler(data: AirCoolerFormValues): Promise<{ id: string }> {
  return api.post<AirCooler>('/air-coolers', data).then((res) => ({ id: res.data.id }))
}

export function deleteAirCooler(id: string): Promise<void> {
  return api.delete(`/air-coolers/${id}`).then(() => undefined)
}
