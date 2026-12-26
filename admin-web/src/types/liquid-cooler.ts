// key -> value for the category's spec sheet (GET /api/spec-fields/liquidCooler).
export type LiquidCoolerSpecs = Record<string, string>

export interface LiquidCooler {
  id: string
  sku: string
  name: string
  brand: string
  sellingPrice: number
  /** null = no promo running. */
  promoPrice: number | null
  costPrice: number
  stock: number
  publishImmediately: boolean
  specs: LiquidCoolerSpecs
  description: string
  updatedAt: string
}
