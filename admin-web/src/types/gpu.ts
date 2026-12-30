// 'available' never existed on the backend (ProductStatus is
// active|inactive|preorder|discontinued, plus low_stock|out_of_stock derived
// at read time from stock — see Backend-web/src/lib/stockStatus.ts) — widened
// to the real 6-value set, 'available' usages replaced with 'active'.
export type GpuStatus = 'active' | 'inactive' | 'preorder' | 'discontinued' | 'low_stock' | 'out_of_stock'

// key -> value for the category's spec sheet (GET /api/spec-fields/gpu).
export type GpuSpecs = Record<string, string>

export interface Gpu {
  id: string
  badge: 'sale' | 'bestseller' | 'new' | 'hot' | null
  isRecommended: boolean
  sku: string
  name: string
  brand: string
  series: string
  model: string
  chipsetModel: string
  memorySize: string
  sellingPrice: number
  /** null = no promo running. */
  promoPrice: number | null
  stock: number
  status: GpuStatus
  specs: GpuSpecs
  description: string
  updatedAt: string
}
