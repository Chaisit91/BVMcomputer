// Widened to the backend's real ProductStatus set (active|inactive|preorder|
// discontinued) plus the two read-only derived labels (low_stock|out_of_stock)
// computed from stock at read time — see Backend-web/src/lib/stockStatus.ts.
export type RamPublishStatus = 'active' | 'inactive' | 'preorder' | 'discontinued' | 'low_stock' | 'out_of_stock'

// key -> value for the category's spec sheet (GET /api/spec-fields/ram).
export type RamSpecs = Record<string, string>

export interface ExtraSpec {
  id: string
  name: string
  detail: string
}

export interface Ram {
  id: string
  badge: 'sale' | 'bestseller' | 'new' | 'hot' | null
  isRecommended: boolean
  sku: string
  name: string
  brand: string
  series: string
  sellingPrice: number
  promoEnabled: boolean
  promoPrice: number
  stock: number
  status: RamPublishStatus
  specs: RamSpecs
  extraSpecs: ExtraSpec[]
  videoLinks: string[]
  description: string
  updatedAt: string
}
