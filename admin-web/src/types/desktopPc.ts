export type DesktopPcCategory = 'desktop' | 'mini_pc' | 'all_in_one' | 'ai_workstation' | 'ai_enterprise'
// Matches backend ProductStatus (active/inactive/preorder/discontinued,
// stored) plus low_stock/out_of_stock (derived server-side from stock count).
export type DesktopPcStatus = 'active' | 'inactive' | 'preorder' | 'discontinued' | 'low_stock' | 'out_of_stock'

export interface DesktopPcSpecs {
  cpu: string
  gpu: string
  mainboard: string
  ram: string
  storage: string
  psu: string
  case: string
  cooling: string
  os: string
  warranty: string
}

export interface DesktopPc {
  id: string
  sku: string
  name: string
  category: DesktopPcCategory
  status: DesktopPcStatus
  specSummary: string
  price: number
  stock: number
  description: string
  highlights: string[]
  specs: DesktopPcSpecs
  // slot -> real Product id, e.g. { cpu: 'ck1...' } — resolves each
  // ProductPicker's current selection on the edit form. `specs` above only
  // has the resolved display name.
  componentIds: Record<'cpu' | 'gpu' | 'motherboard' | 'ram' | 'storage' | 'psu' | 'case' | 'cooling', string>
  usageType: string
  badge: 'sale' | 'bestseller' | 'new' | 'hot' | null
  isRecommended: boolean
  updatedAt: string
}

export interface DesktopPcSummary {
  total: number
  selling: number
  lowStock: number
  discontinued: number
}
