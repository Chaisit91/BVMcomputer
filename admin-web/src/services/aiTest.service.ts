import { api } from '../lib/api'

// Backend-web /api/ai/* — the PC-builder compatibility service, through the backend.

export const shopCategories = ['cpu', 'motherboard', 'gpu', 'ram', 'cooling', 'case', 'psu', 'storage'] as const
export type ShopCategory = (typeof shopCategories)[number]

export const shopCategoryLabels: Record<ShopCategory, string> = {
  cpu: 'CPU', motherboard: 'Mainboard', gpu: 'GPU', ram: 'RAM',
  cooling: 'CPU Cooler', case: 'Case', psu: 'PSU', storage: 'Storage',
}

export type AiCategory = 'cpu' | 'motherboard' | 'gpu' | 'ram' | 'cpu_cooler' | 'case' | 'psu' | 'ssd' | 'hdd'

/** AI catalog categories a shop category can map to (storage is SSD or HDD). */
export const aiCategoriesFor: Record<ShopCategory, AiCategory[]> = {
  cpu: ['cpu'], motherboard: ['motherboard'], gpu: ['gpu'], ram: ['ram'],
  cooling: ['cpu_cooler'], case: ['case'], psu: ['psu'], storage: ['ssd', 'hdd'],
}

export interface AiHealth {
  status: string
  catalog_count: number
  model_enabled: boolean
  catalog_policy: string
  year_range?: [number, number] | null
}

export interface AiPart {
  part_id: string
  name: string
  category: AiCategory
  brand?: string | null
  release_year?: number | null
}

export interface ProductMapping {
  id: string
  name: string
  brand: string | null
  sku: string
  category: ShopCategory
  status: string
  aiCatalogId: string | null
  /** null with an aiCatalogId = the stored ID is no longer in the AI catalog. */
  aiName: string | null
}

export interface MappingList {
  items: ProductMapping[]
  counts: { total: number; mapped: number; stale: number }
}

export interface MatchSuggestion {
  productId: string
  productName: string
  category: ShopCategory
  aiCatalogId: string
  aiName: string
  score: number
  confidence: 'high' | 'medium'
  applied: boolean
}

export interface CompatibilityCheck {
  id: string
  title: string
  detail: string
  status: 'compatible' | 'warning' | 'incompatible'
  components: ShopCategory[]
  fix?: string
}

export interface UpgradeRecommendation {
  category: ShopCategory
  tier: 'primary' | 'sequential' | 'skip'
  product: { productId: string; name: string; brand: string; price: number }
  label: string
  reasons: string[]
}

export interface AnalysisResult {
  source: 'ai'
  score: number
  maxScore: number
  checks: CompatibilityCheck[]
  insight: string
  recommendations: UpgradeRecommendation[]
}

export const aiTestService = {
  health: () => api.get<AiHealth>('/ai/health').then((r) => r.data),
  parts: (category: AiCategory, q: string, offset = 0) =>
    api.get<{ total: number; offset: number; parts: AiPart[] }>('/ai/parts', {
      params: { category, q: q || undefined, limit: 20, offset },
    }).then((r) => r.data),
  mappings: (category?: ShopCategory, status: 'all' | 'mapped' | 'unmapped' = 'all') =>
    api.get<MappingList>('/ai/mappings', { params: { category, status } }).then((r) => r.data),
  setMapping: (productId: string, aiCatalogId: string | null) =>
    api.put<{ id: string; aiCatalogId: string | null; aiName: string | null }>(
      `/ai/mappings/${encodeURIComponent(productId)}`, { aiCatalogId }).then((r) => r.data),
  suggest: (apply: boolean, category?: ShopCategory) =>
    api.post<{ checked: number; applied: number; suggestions: MatchSuggestion[] }>(
      '/ai/mappings/suggest', { apply, category }).then((r) => r.data),
  analyze: (parts: Partial<Record<ShopCategory, string>>, usage: string) =>
    api.post<AnalysisResult>('/ai/analyze', {
      currentSpec: Object.fromEntries(Object.entries(parts).filter(([, id]) => id).map(([key, id]) => [key, { productId: id }])),
      upgrades: {},
      usage,
    }).then((r) => r.data),
}
