import { publicationFields } from '../../lib/catalogPresentation'
import { Product, ProductVideoLink, CpuBenchmark, assertValidProductPricing } from './cpu.model'
import { generateSku } from '../product/product.model'
import { deriveDisplayStatus } from '../../lib/stockStatus'
import { upsertSpecValues, assertNoDuplicateProductName } from '../../lib/categoryRepository'
import { presentSpecs } from '../../lib/catalogPresentation'
import { prisma } from '../../lib/prisma'

// Most CPU specs are Cpu columns; the rest of the CPU spec sheet (src/lib/specCatalog.ts,
// e.g. CPU Cooler) is SpecField values, same as the other categories.
const include = { cpu: { include: { benchmarks: true } }, videoLinks: true, specValues: { include: { field: true } } } as const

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
const CPU_FIELDS = [
  'series',
  'processorLine',
  'socket',
  'processorNumber',
  'cores',
  'threads',
  'baseFrequencyGhz',
  'maxTurboFrequencyGhz',
  'l2CacheMb',
  'l3CacheMb',
  'graphics',
  'tdpWatts',
  'maxTdpWatts',
]

// NOT NULL Cpu columns that are not on the CPU spec sheet, so the admin form no
// longer sends them. Used on create only; updates leave stored values alone.
const CPU_DEFAULTS = { processorLine: '', maxTdpWatts: 0 }

function split(body: Record<string, unknown>) {
  const product: any = {}
  const cpu: any = {}
  for (const [key, value] of Object.entries(body)) {
    if (CPU_FIELDS.includes(key)) cpu[key] = value
    else if (PRODUCT_FIELDS.includes(key)) product[key] = value
  }
  // The admin form collects whole years (matches how warranty is actually sold
  // and how the storefront already displays it — formatWarrantyMonths); the
  // column stays warrantyMonths since that's what's already stored.
  if (typeof body.warrantyYears === 'number') cpu.warrantyMonths = body.warrantyYears * 12
  return { product, cpu }
}

function shape(row: any) {
  if (!row) return row
  const { cpu, videoLinks, specValues, ...own } = row
  const { warrantyMonths, ...cpuRest } = cpu
  return {
    ...own,
    ...cpuRest,
    warrantyYears: warrantyMonths / 12,
    status: deriveDisplayStatus(own.status, own.stock),
    benchmarks: cpu.benchmarks.map(({ id, name, score, unit }: any) => ({ id, name, score, unit })),
    videoLinks: videoLinks.map((v: any) => v.url),
    specs: presentSpecs('cpu', Object.fromEntries(specValues.map((v: any) => [v.field.key, v.value]))),
  }
}

export const cpuRepository = {
  findMany: async () => (await Product.findMany({ where: { category: 'cpu' }, include })).map(shape),

  findById: async (id: string) => shape(await Product.findUnique({ where: { id }, include })),

  create: async (data: any) => {
    const { benchmarks, videoLinks, specs, ...body } = data
    const { product, cpu } = split(publicationFields(body))
    await assertNoDuplicateProductName('cpu', product.name)
    product.sku = generateSku('CPU')
    assertValidProductPricing(product)
    const created = await Product.create({
      data: {
        ...product,
        category: 'cpu',
        cpu: { create: { ...CPU_DEFAULTS, ...cpu, benchmarks: { create: benchmarks ?? [] } } },
      },
    })
    if (specs) await prisma.$transaction((tx) => upsertSpecValues(tx, 'cpu', created.id, specs))
    if (videoLinks?.length) {
      await ProductVideoLink.createMany({
        data: videoLinks.map((url: string) => ({ productId: created.id, url })),
      })
    }
    return cpuRepository.findById(created.id)
  },

  update: async (id: string, data: any) => {
    const { benchmarks, videoLinks, specs, ...body } = data
    const { product, cpu } = split(publicationFields(body))
    assertValidProductPricing(product)

    await Product.update({
      where: { id },
      data: { ...product, ...(Object.keys(cpu).length ? { cpu: { update: cpu } } : {}) },
    })

    if (specs) await prisma.$transaction((tx) => upsertSpecValues(tx, 'cpu', id, specs))

    if (benchmarks) {
      await CpuBenchmark.deleteMany({ where: { cpuId: id } })
      if (benchmarks.length) {
        await CpuBenchmark.createMany({
          data: benchmarks.map((b: any) => ({ cpuId: id, name: b.name, score: b.score, unit: b.unit })),
        })
      }
    }

    if (videoLinks) {
      await ProductVideoLink.deleteMany({ where: { productId: id } })
      if (videoLinks.length) {
        await ProductVideoLink.createMany({ data: videoLinks.map((url: string) => ({ productId: id, url })) })
      }
    }

    return cpuRepository.findById(id)
  },

  // Product is the root — deleting it cascades to Cpu, benchmarks, and video links.
  remove: (id: string) => Product.delete({ where: { id } }),
}
