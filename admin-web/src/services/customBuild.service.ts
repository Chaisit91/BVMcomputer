import { api, nullIfNotFound } from '../lib/api'
import type { CustomBuildCreateFormValues, CustomBuildEditFormValues } from '../schemas/customBuild.schema'
import { COMPONENT_SLOTS, type ComponentSlot } from '../types/componentSlots'
import type { CustomBuild, CustomBuildPrices } from '../types/customBuild'

// Backend Decimal fields (`prices.<slot>`, `total`) serialize as strings over
// JSON — coerce to numbers here so arithmetic/sorting/toLocaleString work.
function fromApi(raw: any): CustomBuild {
  // A customer's request can arrive with some or all parts still unpicked.
  const perSlot = <T>(pick: (slot: ComponentSlot) => T) => Object.fromEntries(COMPONENT_SLOTS.map((slot) => [slot, pick(slot)]))
  const prices = perSlot((slot) => Number(raw.prices?.[slot] ?? 0)) as unknown as CustomBuildPrices
  return {
    ...raw,
    customer: raw.customerNameSnapshot,
    prices,
    components: perSlot((slot) => raw.components?.[slot] ?? '-') as unknown as CustomBuild['components'],
    componentIds: perSlot((slot) => raw.componentIds?.[slot] ?? '') as CustomBuild['componentIds'],
    total: Number(raw.total),
  }
}

export function getCustomBuilds(): Promise<CustomBuild[]> {
  return api.get<any[]>('/custom-builds').then((res) => res.data.map(fromApi))
}

export function deleteCustomBuild(id: string): Promise<void> {
  return api.delete(`/custom-builds/${id}`).then(() => undefined)
}

export function getCustomBuildDetail(id: string): Promise<CustomBuild | null> {
  return api
    .get<any>(`/custom-builds/${id}`)
    .then((res) => fromApi(res.data))
    .catch(nullIfNotFound)
}

// ponytail: CustomBuild.orderNo is required + unique with no backend default
// (see Backend-web/prisma/schema.prisma) and there's no admin field for it —
// generate a unique-enough number client-side. Swap for a server-side
// sequence if collisions ever matter at real volume.
function generateOrderNo(): string {
  return `ORD-${Date.now()}`
}

export function saveCustomBuild(id: string, data: CustomBuildEditFormValues): Promise<void> {
  return api.put(`/custom-builds/${id}`, data).then(() => undefined)
}

export function createCustomBuild(data: CustomBuildCreateFormValues): Promise<{ id: string }> {
  const { customer, ...rest } = data
  const body = { ...rest, customerNameSnapshot: customer, orderNo: generateOrderNo() }
  return api.post<{ id: string }>('/custom-builds', body).then((res) => ({ id: res.data.id }))
}

export function uploadAiPreviewImage(id: string, file: File): Promise<CustomBuild> {
  const formData = new FormData()
  formData.append('image', file)
  return api.post<any>(`/custom-builds/${id}/ai-preview-image`, formData).then((res) => fromApi(res.data))
}

export interface ConvertToOrderInput {
  customerPhone?: string
  shippingAddress?: string
  subdistrict?: string
  district?: string
  province?: string
  postalCode?: string
  paymentMethod?: string
}

export interface ConvertToOrderResult {
  orderId: string
  orderCode: string
  total: number
}

export function convertCustomBuildToOrder(id: string, input: ConvertToOrderInput): Promise<ConvertToOrderResult> {
  return api.post<ConvertToOrderResult>(`/custom-builds/${id}/convert-to-order`, input).then((res) => res.data)
}
