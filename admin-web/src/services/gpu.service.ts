import { api, nullIfNotFound } from '../lib/api'
import { toPromoPriceField } from '../lib/promoPrice'
import type { GpuFormValues } from '../schemas/gpu.schema'
import type { Gpu } from '../types/gpu'

// Prisma's Decimal fields (sellingPrice) serialize to JSON as strings, not
// numbers — coerce here so arithmetic/sorting/toLocaleString downstream isn't
// silently operating on strings.
function fromApi(row: any): Gpu {
  return { ...row, sellingPrice: Number(row.sellingPrice), promoPrice: row.promoPrice == null ? null : Number(row.promoPrice) }
}

// A promo is just a non-null promoPrice on the backend; the form has an explicit toggle + number.
function toApiBody(data: GpuFormValues) {
  const { promoEnabled, promoPrice, ...rest } = data
  return { ...rest, promoPrice: toPromoPriceField(promoEnabled, promoPrice) }
}

export function getGpus(): Promise<Gpu[]> {
  return api.get<Gpu[]>('/gpus').then((res) => res.data.map(fromApi))
}

export function getGpuDetail(id: string): Promise<Gpu | null> {
  return api
    .get<Gpu>(`/gpus/${id}`)
    .then((res) => fromApi(res.data))
    .catch(nullIfNotFound)
}

export function saveGpu(id: string, data: GpuFormValues): Promise<void> {
  return api.put(`/gpus/${id}`, toApiBody(data)).then(() => undefined)
}

export function createGpu(data: GpuFormValues): Promise<{ id: string }> {
  return api.post<Gpu>('/gpus', toApiBody(data)).then((res) => ({ id: res.data.id }))
}

export function deleteGpu(id: string): Promise<void> {
  return api.delete(`/gpus/${id}`).then(() => undefined)
}
