import type { PaletteColor } from './palette'

// The shape of Product.modelLook (prisma/schema.prisma): a product's colours and
// finishes for its 3D model, read from its photo by model-look.service.ts and
// applied by the storefront's 3D build view to the model's materials, by name.

export interface LookMaterial {
  /** #rrggbb; absent = keep the model's own colour. */
  color?: string
  /** 0-1; absent = keep. */
  metalness?: number
  /** 0-1; absent = keep. */
  roughness?: number
}

export type LookMaterials = Record<string, LookMaterial>

export interface ModelLook {
  /** The .glb whose material names `materials` uses. */
  modelUrl: string
  /** The product photo the colours were read from. */
  imageUrl: string
  palette: PaletteColor[]
  materials: LookMaterials
  /** Thai, one or two sentences: what was changed and why. */
  summary: string
  generatedAt: string
  /** The product's shape read from its photos, for its generated 3D model (productForm.ts). */
  form?: Record<string, string>
}

const HEX = /^#[0-9a-f]{6}$/i
const unit = (v: unknown) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : undefined)

/** The materials of a stored look, re-checked — the JSON column takes anything. */
export function lookMaterials(stored: unknown): LookMaterials | null {
  const materials = (stored as Partial<ModelLook> | null)?.materials
  if (!materials || typeof materials !== 'object') return null
  const out: LookMaterials = {}
  for (const [name, m] of Object.entries(materials)) {
    const look: LookMaterial = {}
    if (typeof m?.color === 'string' && HEX.test(m.color)) look.color = m.color.toLowerCase()
    if (unit(m?.metalness) !== undefined) look.metalness = m.metalness
    if (unit(m?.roughness) !== undefined) look.roughness = m.roughness
    if (Object.keys(look).length) out[name] = look
  }
  return Object.keys(out).length ? out : null
}
