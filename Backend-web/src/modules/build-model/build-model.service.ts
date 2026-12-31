import { z } from 'zod'
import { prisma } from '../../lib/prisma'
import { ValidationError } from '../../lib/errors'
import { SHOP_PART_CATEGORIES, categoriesOfSlot, type ShopPartCategory } from '../compatibility/categories'
import type { CatalogCategory } from '../../../generated/prisma'
import { isConverted } from '../product-model-asset/modelConversion'
import { lookMaterials, type LookMaterials } from '../model-look/modelLook'

// The 3D models for the storefront's "ดูเครื่องแบบ 3D" viewer. Each picked part
// gets its own .glb when it has one; otherwise the newest .glb of its category
// stands in (exact: false — a look-alike, not that exact product). The case and
// motherboard models also hold the Mount_* points every other part is placed
// on, so when one isn't picked its category model is still sent as `layout`:
// the viewer uses its mount points but doesn't draw it.
// Every uploaded model is converted into a web .glb (product-model-asset/
// modelConversion.ts); that file is used first. A .glb the admin uploaded stands in
// until its conversion is done (or when Blender isn't available).

export const buildModelsRequestSchema = z.object({
  selected: z.partialRecord(z.enum(SHOP_PART_CATEGORIES), z.string().trim().min(1).max(200)).default({}),
})

export interface BuildModelPart {
  slot: ShopPartCategory
  productId: string
  name: string
  category: CatalogCategory
  url: string
  /** false when the product has no model of its own and a same-category model stands in. */
  exact: boolean
  /**
   * The product's own colours/finishes read from its photo (modules/model-look), by material
   * name; the viewer applies the ones its model has. Null when none were made.
   */
  materials: LookMaterials | null
}

const glbOnly = { fileName: { endsWith: '.glb', mode: 'insensitive' as const } }

/** The converted web .glb if there is one, otherwise the newest uploaded .glb. */
const pickModel = <T extends { url: string }>(assets: T[]) => assets.find(isConverted) ?? assets[0]

/**
 * The 3D model a product is shown with: its own .glb, else the newest .glb of its category
 * (exact: false). Null when neither exists.
 */
export async function productModel(product: { category: CatalogCategory; modelAssets: { url: string }[] }) {
  const own = pickModel(product.modelAssets)?.url
  const url = own ?? (await newestCategoryModel([product.category]))?.url
  return url ? { url, exact: Boolean(own) } : null
}

/** The same per-product model query getBuildModels uses, for callers that load one product. */
export const productModelAssetsSelect = { where: glbOnly, orderBy: { createdAt: 'desc' as const }, select: { url: true } }

async function newestCategoryModel(categories: CatalogCategory[]) {
  const assets = await prisma.productModelAsset.findMany({
    where: { ...glbOnly, product: { category: { in: categories } } },
    orderBy: { createdAt: 'desc' },
    take: 20,
    select: { url: true },
  })
  return pickModel(assets)
}

export async function getBuildModels(body: unknown) {
  const parsed = buildModelsRequestSchema.safeParse(body)
  if (!parsed.success) throw new ValidationError(parsed.error.issues.map((i) => i.message).join(', '))
  const selected = parsed.data.selected

  const products = await prisma.product.findMany({
    where: { id: { in: Object.values(selected) as string[] }, status: 'active' },
    select: {
      id: true, name: true, category: true, modelLook: true,
      modelAssets: productModelAssetsSelect,
    },
  })

  const parts: BuildModelPart[] = []
  for (const slot of SHOP_PART_CATEGORIES) {
    const product = products.find((p) => p.id === selected[slot])
    if (!product || !categoriesOfSlot(slot).includes(product.category)) continue
    // A stand-in from the product's own category (an air cooler never stands in for a liquid one).
    const model = await productModel(product)
    if (model) {
      parts.push({
        slot, productId: product.id, name: product.name, category: product.category, ...model,
        materials: lookMaterials(product.modelLook),
      })
    }
  }

  const layout: Partial<Record<'case' | 'motherboard', string>> = {}
  for (const host of ['case', 'motherboard'] as const) {
    if (parts.some((p) => p.slot === host)) continue
    const model = await newestCategoryModel([host])
    if (model) layout[host] = model.url
  }

  return { parts, layout }
}
