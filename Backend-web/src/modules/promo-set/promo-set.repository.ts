import { publicationFields } from '../../lib/catalogPresentation'
import { Product, PromoSetComponent, PromoSetExtraPart, PromoSetHighlight, PromoSetVideoLink, assertValidProductPricing } from './promo-set.model'
import { prisma } from '../../lib/prisma'
import { generateSku } from '../product/product.model'
import { deriveDisplayStatus } from '../../lib/stockStatus'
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

function shape(row: any) {
  const { promoSet, ...own } = row
  const components: Record<string, string> = {}
  // Raw slot -> productId, alongside the resolved-name `components` above —
  // the edit form needs the actual id to preselect each ProductPicker dropdown.
  const componentIds: Record<string, string> = {}
  for (const p of promoSet.parts) {
    components[p.slot] = p.product.name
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

/**
 * Sets with everything they hold. Each table is asked at the same time and joined here: nested in one query,
 * Prisma asks them one after another, and every trip to the database costs 40 ms or more.
 */
async function load(id?: string) {
  const own = { where: { promoSetId: id } }
  const [products, sets, parts, extraParts, highlights, videoLinks, images] = await Promise.all([
    Product.findMany({ where: { id, category: 'promo_set' } }),
    prisma.promoSet.findMany({ where: { productId: id } }),
    PromoSetComponent.findMany(own),
    PromoSetExtraPart.findMany(own),
    PromoSetHighlight.findMany(own),
    PromoSetVideoLink.findMany(own),
    // Main picture first, so the admin cards can show it.
    prisma.productImage.findMany({
      where: id ? { productId: id } : { product: { category: 'promo_set' } },
      orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
    }),
  ])
  const names = new Map(
    (await Product.findMany({ where: { id: { in: [...new Set(parts.map((part) => part.productId))] } }, select: { id: true, name: true } })).map(
      (product) => [product.id, product.name],
    ),
  )
  const bySet = new Map(sets.map((set) => [set.productId, set]))
  const [partsOf, extrasOf, highlightsOf, videosOf, imagesOf] = [parts, extraParts, highlights, videoLinks, images].map((rows) => {
    const groups = new Map<string, any[]>()
    for (const row of rows as any[]) {
      const key = row.promoSetId ?? row.productId
      groups.set(key, [...(groups.get(key) ?? []), row])
    }
    return groups
  })
  return products.flatMap((product) => {
    const set = bySet.get(product.id)
    if (!set) return []
    return shape({
      ...product,
      images: imagesOf.get(product.id) ?? [],
      promoSet: {
        ...set,
        parts: (partsOf.get(product.id) ?? []).map((part) => ({ ...part, product: { name: names.get(part.productId) } })),
        extraParts: extrasOf.get(product.id) ?? [],
        highlights: highlightsOf.get(product.id) ?? [],
        videoLinks: videosOf.get(product.id) ?? [],
      },
    })
  })
}

export const promoSetRepository = {
  findMany: () => load(),

  findById: async (id: string) => (await load(id))[0] ?? null,

  // ponytail: expects `components` as { <slot>: productId } — see desktop-pc.repository.ts
  create: async (data: any) => {
    const { components, extraParts, highlights, videoLinks, ...body } = data
    const { product, promoSet } = split(publicationFields(body))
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
    const { product, promoSet } = split(publicationFields(body))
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
