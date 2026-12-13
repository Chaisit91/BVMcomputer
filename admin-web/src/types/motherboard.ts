// key -> value for the category's spec sheet (GET /api/spec-fields/motherboard).
export type MotherboardSpecs = Record<string, string>

export interface Motherboard {
  id: string
  sku: string
  name: string
  brand: string
  sellingPrice: number
  costPrice: number
  stock: number
  publishImmediately: boolean
  specs: MotherboardSpecs
  description: string
  updatedAt: string
}
