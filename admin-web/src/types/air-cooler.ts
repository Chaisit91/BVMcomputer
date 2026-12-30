// key -> value for the category's spec sheet (GET /api/spec-fields/airCooler).
export type AirCoolerSpecs = Record<string, string>

export interface AirCooler {
  id: string
  badge: 'sale' | 'bestseller' | 'new' | 'hot' | null
  isRecommended: boolean
  sku: string
  name: string
  brand: string
  sellingPrice: number
  /** null = no promo running. */
  promoPrice: number | null
  costPrice: number | null
  stock: number
  publishImmediately: boolean
  specs: AirCoolerSpecs
  description: string
  updatedAt: string
}
