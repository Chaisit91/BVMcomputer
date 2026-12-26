import { Product, PromoSetComponent, PromoSetExtraPart, PromoSetHighlight, PromoSetVideoLink, assertValidProductPricing } from './promo-set.model'
import { generateSku } from '../product/product.model'
import { deriveDisplayStatus } from '../../lib/stockStatus'
import { getProductName } from '../../lib/productLookup'
import { assertNoDuplicateProductName } from '../../lib/categoryRepository'

const PRODUCT_FIELDS = [
  'sku',
  'name',
  'brand',
  'sellingPrice',
  'costPrice',
  'promoPrice',
  'stock',
  'status',
  'publishImmediately',
  'description',
  'badge',
  'isRecommended',
  'dealStartStock',
]
const PROMO_SET_FIELDS = ['code', 'specSummary', 'notes', 'usageType']

function split(body: Record<string, unknown>) {
  const product: any = {}
  const promoSet: any = {}
  for (const [key, value] of Object.entries(body)) {
    if (PROMO_SET_FIELDS.includes(key)) promoSet[key] = value
    else if (PRODUCT_FIELDS.includes(key)) product[key] = value
  }
  return { product, promoSet }
}

async function shape(row: any) {
  const { promoSet, ...own } = row
  const components: Record<string, string> = {}
  // Raw slot -> productId, alongside the resolved-name `components` above —
  // the edit form needs the actual id to preselect each ProductPicker dropdown.
  const componentIds: Record<string, string> = {}
  for (const p of promoSet.parts) {
    components[p.slot] = await getProductName(p.productId)
    componentIds[p.slot] = p.productId
  }
  return {
    ...own,
    code: promoSet.code,
    specSummary: promoSet.specSummary,
    notes: promoSet.notes,
    usageType: promoSet.usageType,
    status: deriveDisplayStatus(own.status, own.stock),
    components,
    componentIds,
    extraParts: promoSet.extraParts.map((e: any) => ({ id: e.id, name: e.name, value: e.value })),
    highlights: promoSet.highlights.map((h: any) => h.text),
    videoLinks: promoSet.videoLinks.map((v: any) => v.url),
  }
}

const include = {
  promoSet: { include: { parts: true, extraParts: true, highlights: true, videoLinks: true } },
  // Main picture first, so the admin cards can show it.
  images: { orderBy: [{ isPrimary: 'desc' as const }, { sortOrder: 'asc' as const }] },
}

export const promoSetRepository = {
  findMany: async () => {
    const rows = await Product.findMany({ where: { category: 'promo_set' }, include })
    return Promise.all(rows.map(shape))
  },

  findById: async (id: string) => {
    const row = await Product.findUnique({ where: { id }, include })
    return row ? shape(row) : null
  },

  // ponytail: expects `components` as { <slot>: productId } — see desktop-pc.repository.ts
  create: async (data: any) => {
    const { components, extraParts, highlights, videoLinks, ...body } = data
    const { product, promoSet } = split(body)
    await assertNoDuplicateProductName('promo_set', product.name)
    // code and sku are kept equal — PromoSet.code doubles as its Product's
    // sku (see promoSet.service.ts on the frontend) — both system-generated.
    const code = generateSku('PROMO')
    product.sku = code
    promoSet.code = code
    assertValidProductPricing(product)

    const created = await Product.create({
      data: {
        ...product,
        category: 'promo_set',
        promoSet: {
          create: {
            ...promoSet,
            parts: { create: Object.entries(components ?? {}).map(([slot, productId]) => ({ slot, productId })) as any },
            extraParts: { create: extraParts ?? [] },
            highlights: { create: (highlights ?? []).map((text: string) => ({ text })) },
            videoLinks: { create: (videoLinks ?? []).map((url: string) => ({ url })) },
          },
        },
      },
    })
    return promoSetRepository.findById(created.id)
  },

  update: async (id: string, data: any) => {
    const { components, extraParts, highlights, videoLinks, ...body } = data
    const { product, promoSet } = split(body)
    assertValidProductPricing(product)

    await Product.update({
      where: { id },
      data: { ...product, ...(Object.keys(promoSet).length ? { promoSet: { update: promoSet } } : {}) },
    })

    if (components) {
      await PromoSetComponent.deleteMany({ where: { promoSetId: id } })
      await PromoSetComponent.createMany({
        data: Object.entries(components).map(([slot, productId]) => ({ promoSetId: id, slot, productId })) as any,
      })
    }

    if (extraParts) {
      await PromoSetExtraPart.deleteMany({ where: { promoSetId: id } })
      if (extraParts.length) {
        await PromoSetExtraPart.createMany({
          data: extraParts.map((e: any) => ({ promoSetId: id, name: e.name, value: e.value })),
        })
      }
    }

    if (highlights) {
      await PromoSetHighlight.deleteMany({ where: { promoSetId: id } })
      if (highlights.length) {
        await PromoSetHighlight.createMany({ data: highlights.map((text: string) => ({ promoSetId: id, text })) })
      }
    }

    if (videoLinks) {
      await PromoSetVideoLink.deleteMany({ where: { promoSetId: id } })
      if (videoLinks.length) {
        await PromoSetVideoLink.createMany({ data: videoLinks.map((url: string) => ({ promoSetId: id, url })) })
      }
    }

    return promoSetRepository.findById(id)
  },

  remove: (id: string) => Product.delete({ where: { id } }),
}
