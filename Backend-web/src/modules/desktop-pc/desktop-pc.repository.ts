import { Product, DesktopPcComponent, DesktopPcHighlight, assertValidProductPricing } from './desktop-pc.model'
import { generateSku } from '../product/product.model'
import { deriveDisplayStatus } from '../../lib/stockStatus'
import { getProductName } from '../../lib/productLookup'
import { assertNoDuplicateProductName } from '../../lib/categoryRepository'

// admin-web's DesktopPcSpecs interface calls the motherboard slot "mainboard"
const SLOT_TO_SPEC_KEY: Record<string, string> = {
  cpu: 'cpu',
  gpu: 'gpu',
  motherboard: 'mainboard',
  ram: 'ram',
  storage: 'storage',
  psu: 'psu',
  case: 'case',
  cooling: 'cooling',
}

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
// DesktopPc.category (DesktopPcCategory: desktop/mini_pc/...) is a different
// axis than Product.category (always "desktop_pc" here) — kept as its own key.
const DESKTOP_PC_FIELDS = ['category', 'specSummary', 'os', 'warranty', 'usageType']

function split(body: Record<string, unknown>) {
  const product: any = {}
  const desktopPc: any = {}
  for (const [key, value] of Object.entries(body)) {
    if (DESKTOP_PC_FIELDS.includes(key)) desktopPc[key] = value
    else if (PRODUCT_FIELDS.includes(key)) product[key] = value
  }
  return { product, desktopPc }
}

async function shape(row: any) {
  const { desktopPc, components, ...own } = row
  const specs: Record<string, string> = { os: desktopPc.os, warranty: desktopPc.warranty }
  // Raw slot -> productId, alongside the resolved-name `specs` above — the
  // edit form needs the actual id to preselect each ProductPicker dropdown,
  // `specs` only ever had the display name.
  const componentIds: Record<string, string> = {}
  for (const c of components) {
    specs[SLOT_TO_SPEC_KEY[c.slot]] = await getProductName(c.productId)
    componentIds[c.slot] = c.productId
  }
  return {
    ...own,
    category: desktopPc.category,
    status: deriveDisplayStatus(own.status, own.stock),
    specSummary: desktopPc.specSummary,
    usageType: desktopPc.usageType,
    specs,
    componentIds,
    highlights: row.highlights.map((h: any) => h.text),
  }
}

export const desktopPcRepository = {
  findMany: async () => {
    const rows = await Product.findMany({
      where: { category: 'desktop_pc' },
      include: { desktopPc: { include: { components: true, highlights: true } } },
    })
    return Promise.all(rows.map((r) => shape({ ...r, ...r.desktopPc })))
  },

  findById: async (id: string) => {
    const row = await Product.findUnique({
      where: { id },
      include: { desktopPc: { include: { components: true, highlights: true } } },
    })
    return row ? shape({ ...row, ...row.desktopPc }) : null
  },

  // ponytail: expects `components` as { <slot>: productId } — the frontend
  // form still sends free-text names for these slots, so create/update won't
  // work correctly until that form is switched to pick real catalog products.
  create: async (data: any) => {
    const { components, highlights, ...body } = data
    const { product, desktopPc } = split(body)
    await assertNoDuplicateProductName('desktop_pc', product.name)
    product.sku = generateSku('DESKTOP')
    assertValidProductPricing(product)

    const created = await Product.create({
      data: {
        ...product,
        category: 'desktop_pc',
        desktopPc: {
          create: {
            ...desktopPc,
            components: { create: Object.entries(components ?? {}).map(([slot, productId]) => ({ slot, productId })) as any },
            highlights: { create: (highlights ?? []).map((text: string) => ({ text })) },
          },
        },
      },
    })
    return desktopPcRepository.findById(created.id)
  },

  update: async (id: string, data: any) => {
    const { components, highlights, ...body } = data
    const { product, desktopPc } = split(body)
    assertValidProductPricing(product)

    await Product.update({
      where: { id },
      data: { ...product, ...(Object.keys(desktopPc).length ? { desktopPc: { update: desktopPc } } : {}) },
    })

    if (components) {
      await DesktopPcComponent.deleteMany({ where: { desktopPcId: id } })
      await DesktopPcComponent.createMany({
        data: Object.entries(components).map(([slot, productId]) => ({ desktopPcId: id, slot, productId })) as any,
      })
    }

    if (highlights) {
      await DesktopPcHighlight.deleteMany({ where: { desktopPcId: id } })
      if (highlights.length) {
        await DesktopPcHighlight.createMany({ data: highlights.map((text: string) => ({ desktopPcId: id, text })) })
      }
    }

    return desktopPcRepository.findById(id)
  },

  remove: (id: string) => Product.delete({ where: { id } }),
}
