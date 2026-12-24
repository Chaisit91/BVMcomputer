import { prisma } from '../../lib/prisma'
import { catalogCategoryToIconKey, catalogCategoryToSlug, slugToCatalogCategory } from '../../lib/catalogSlug'
import { formatClockRange, formatMb, formatWarrantyMonths, formatWatts } from '../../lib/formatSpec'
import { toCategoryBadge, toHomeBadge } from '../../lib/publicBadge'
import { SPEC_CATALOG } from '../../lib/specCatalog'
import type { CatalogCategory, PartCategory } from '../../../generated/prisma'

// ---- shared bits every category transform needs ----

const productInclude = {
  specValues: { include: { field: true } },
  images: { orderBy: [{ isPrimary: 'desc' as const }, { sortOrder: 'asc' as const }], take: 1 },
  // Real "ขายแล้ว X ชิ้น" — counted the moment an order is placed (not
  // delivery), same as how Shopee/Lazada update it; only cancelled orders
  // don't count, everything else (pending/preparing/shipping/completed) does.
  orderLineItems: { select: { quantity: true }, where: { order: { status: { not: 'cancelled' as const } } } },
}

type ProductWithCommon = Awaited<ReturnType<typeof findRawByCategory>>[number]

function specMap(row: { specValues: { field: { key: string }; value: string }[] }) {
  return Object.fromEntries(row.specValues.map((v) => [v.field.key, v.value]))
}

// The product page's spec table: the category's whole spec sheet in order
// (src/lib/specCatalog.ts), real columns and SpecField values alike. Empty
// fields are left out rather than shown blank.
function specSheet(row: any): { label: string; value: string }[] {
  const entries = SPEC_CATALOG[row.category as PartCategory]
  if (!entries) return []
  const specs = specMap(row)
  const n = (v: unknown) => Number(v ?? 0)
  const columns: Record<string, () => string> = {
    'Product.brand': () => row.brand ?? '',
    'Cpu.series': () => row.cpu?.series ?? '',
    'Cpu.processorNumber': () => row.cpu?.processorNumber ?? '',
    'Cpu.socket': () => row.cpu?.socket ?? '',
    'Cpu.cores, Cpu.threads': () => (n(row.cpu?.cores) ? `${row.cpu.cores} / ${row.cpu.threads}` : ''),
    'Cpu.baseFrequencyGhz': () => (n(row.cpu?.baseFrequencyGhz) ? `${n(row.cpu.baseFrequencyGhz)} GHz` : ''),
    'Cpu.maxTurboFrequencyGhz': () => (n(row.cpu?.maxTurboFrequencyGhz) ? `${n(row.cpu.maxTurboFrequencyGhz)} GHz` : ''),
    'Cpu.l2CacheMb': () => (n(row.cpu?.l2CacheMb) ? formatMb(n(row.cpu.l2CacheMb)) : ''),
    'Cpu.l3CacheMb': () => (n(row.cpu?.l3CacheMb) ? formatMb(n(row.cpu.l3CacheMb)) : ''),
    'Cpu.graphics': () => row.cpu?.graphics ?? '',
    'Cpu.tdpWatts': () => (n(row.cpu?.tdpWatts) ? formatWatts(row.cpu.tdpWatts) : ''),
    'Cpu.warrantyMonths': () => (n(row.cpu?.warrantyMonths) ? formatWarrantyMonths(row.cpu.warrantyMonths) : ''),
    'Gpu.series': () => row.gpu?.series ?? '',
    'Gpu.model': () => row.gpu?.model ?? '',
    'Gpu.memorySize': () => row.gpu?.memorySize ?? '',
    'Ram.series': () => row.ram?.series ?? '',
  }
  return entries
    .map((entry) => ({ label: entry.label, value: (entry.column ? columns[entry.column]?.() ?? '' : specs[entry.key] ?? '').trim() }))
    .filter((line) => line.value)
}

// The storefront's storage filter (SSD M.2 NVMe / SSD SATA / HDD), read off the
// sheet's Interface and Form Factor since the sheet has no type field.
function storageType(specs: Record<string, string>) {
  const text = `${specs.interface ?? ''} ${specs.formFactor ?? ''}`.toLowerCase()
  if (!text.trim()) return ''
  if (/m\.2|nvme|pcie/.test(text)) return 'SSD M.2 NVMe'
  if (text.includes('3.5')) return 'HDD'
  return 'SSD SATA'
}

function commonFields(row: ProductWithCommon) {
  const price = row.promoPrice ? Number(row.promoPrice) : Number(row.sellingPrice)
  return {
    id: row.id,
    name: row.name,
    brand: row.brand ?? '',
    price,
    inStock: row.stock > 0,
    imageUrl: row.images[0]?.url || undefined,
    badge: toCategoryBadge(row.badge, row.isRecommended),
    soldCount: row.orderLineItems.reduce((sum, item) => sum + item.quantity, 0),
    // No review system exists yet — real zero, not a fabricated number, until one does.
    rating: 0,
    reviewCount: 0,
  }
}

function findRawByCategory(category: CatalogCategory) {
  return prisma.product.findMany({
    where: { category, status: 'active' },
    include: {
      ...productInclude,
      cpu: true,
      gpu: true,
      ram: true,
      case: true,
      psu: true,
      cooling: true,
      desktopPc: { include: { components: { include: { product: true } } } },
      promoSet: { include: { parts: { include: { product: true } } } },
    },
    orderBy: { createdAt: 'desc' },
  })
}

function bundleComponents(parts: { slot: PartCategory; product: { name: string; brand: string | null } }[]) {
  const bySlot = Object.fromEntries(parts.map((p) => [p.slot, p.product]))
  const cpu = bySlot.cpu
  const gpu = bySlot.gpu
  return {
    cpuPlatform: cpu?.brand === 'AMD' ? 'AMD' : 'Intel',
    cpu: cpu?.name ?? '',
    gpu: gpu?.name ?? 'Integrated Graphics',
    ram: bySlot.ram?.name ?? '',
  }
}

// One function per category, each returning the exact shape its
// frontendweb/src/data/<category>Products.ts type expects.
// Air and liquid CPU coolers share the storefront's cooling card shape. `socket`
// lists every CPU socket the cooler fits, from its multi-line CPU Socket spec
// ("Intel® LGA-1700\nAMD AM5" -> "LGA1700, AM5").
function cpuCooler(row: any) {
  const specs = specMap(row)
  const sockets = (specs.cpuSocket ?? '')
    .split(/[\n,/]+/)
    .map((line: string) => line.replace(/intel®?|amd|socket/gi, '').replace(/[\s-]/g, '').toUpperCase())
    .filter(Boolean)
  return {
    ...commonFields(row),
    socket: [...new Set(sockets)].join(', '),
    type: specs.coolerType ?? '',
    fanSize: specs.fanDimensions ?? '',
  }
}

const transforms: Record<CatalogCategory, (row: any) => Record<string, unknown>> = {
  cpu: (row) => ({
    ...commonFields(row),
    socket: row.cpu.socket,
    series: row.cpu.series,
    cores: row.cpu.cores,
    threads: row.cpu.threads,
    clock: formatClockRange(Number(row.cpu.baseFrequencyGhz), Number(row.cpu.maxTurboFrequencyGhz)),
    l2Cache: formatMb(Number(row.cpu.l2CacheMb)),
    l3Cache: formatMb(Number(row.cpu.l3CacheMb)),
    tdp: formatWatts(row.cpu.tdpWatts),
    maxTurboPower: formatWatts(row.cpu.maxTdpWatts),
    warranty: formatWarrantyMonths(row.cpu.warrantyMonths),
  }),

  gpu: (row) => {
    const specs = specMap(row)
    return {
      ...commonFields(row),
      series: row.gpu.series,
      model: row.gpu.model,
      memorySize: row.gpu.memorySize,
      power: specs.powerRequirement ?? '',
      boostClock: specs.boostClock ?? '',
    }
  },

  motherboard: (row) => {
    const specs = specMap(row)
    return {
      ...commonFields(row),
      cpuSupport: specs.cpuSupport ?? '',
      socket: specs.socket ?? '',
      chipset: specs.chipset ?? '',
      formFactor: specs.formFactor ?? '',
      memorySlots: specs.memorySlots ?? '',
      memoryType: specs.memoryType ?? '',
      maxMemory: specs.maxMemory ?? '',
    }
  },

  ram: (row) => {
    const specs = specMap(row)
    return {
      ...commonFields(row),
      series: row.ram.series,
      capacity: specs.capacity ?? '',
      speed: specs.speed ?? '',
      memoryType: specs.memoryType ?? '',
    }
  },

  storage: (row) => {
    const specs = specMap(row)
    return {
      ...commonFields(row),
      type: storageType(specs),
      capacity: specs.capacity ?? '',
      readSpeed: specs.readSpeed ?? '',
    }
  },

  psu: (row) => {
    const specs = specMap(row)
    return {
      ...commonFields(row),
      certification: specs.energyEfficient ?? '',
      wattage: specs.continuousPower ?? '',
      modular: specs.modular ?? '',
    }
  },

  case: (row) => {
    const specs = specMap(row)
    return {
      ...commonFields(row),
      formFactor: specs.formFactor ?? '',
      // Not on the case spec sheet (src/lib/specCatalog.ts): no source for these.
      caseType: '',
      sidePanel: '',
    }
  },

  cooling: (row) => {
    const specs = specMap(row)
    return {
      ...commonFields(row),
      // The cooler spec sheet has no socket field (src/lib/specCatalog.ts).
      socket: '',
      type: specs.fanType ?? '',
      fanSize: specs.fanSize ?? '',
    }
  },

  air_cooler: (row) => cpuCooler(row),
  liquid_cooler: (row) => cpuCooler(row),

  desktop_pc: (row) => ({
    ...commonFields(row),
    usageType: row.desktopPc.usageType ?? '',
    ...bundleComponents(row.desktopPc.components),
  }),

  promo_set: (row) => ({
    ...commonFields(row),
    originalPrice: Number(row.sellingPrice),
    usageType: row.promoSet.usageType ?? '',
    ...bundleComponents(row.promoSet.parts),
  }),
}

export const productCatalogRepository = {
  listByCategory: async (slug: string) => {
    const category = slugToCatalogCategory(slug)
    if (!category) return null
    const rows = await findRawByCategory(category)
    return rows.map(transforms[category])
  },

  getOne: async (slug: string, id: string) => {
    const category = slugToCatalogCategory(slug)
    if (!category) return null
    const row = await prisma.product.findFirst({
      where: { id, category, status: 'active' },
      include: {
        ...productInclude,
        cpu: true,
        gpu: true,
        ram: true,
        case: true,
        psu: true,
        cooling: true,
        desktopPc: { include: { components: { include: { product: true } } } },
        promoSet: { include: { parts: { include: { product: true } } } },
      },
    })
    if (!row) return null
    // Every photo, for the product page's gallery (lists carry only the primary one).
    const images = await prisma.productImage.findMany({
      where: { productId: id },
      orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
      select: { url: true },
    })
    return { ...transforms[category](row), specSheet: specSheet(row), imageUrls: images.map((image) => image.url) }
  },

  search: async (query: string) => {
    const rows = await prisma.product.findMany({
      where: {
        status: 'active',
        OR: [{ name: { contains: query, mode: 'insensitive' } }, { brand: { contains: query, mode: 'insensitive' } }],
      },
      include: productInclude,
      take: 50,
    })
    return rows.map((row) => ({
      id: row.id,
      categorySlug: catalogCategoryToSlug(row.category),
      name: row.name,
      brand: row.brand ?? '',
      price: row.promoPrice ? Number(row.promoPrice) : Number(row.sellingPrice),
      inStock: row.stock > 0,
      imageUrl: row.images[0]?.url || undefined,
      badge: toHomeBadge(row.badge),
    }))
  },

  // GET /products/popular — homeApi's flat Product shape, not a category one.
  popular: async () => {
    const rows = await prisma.product.findMany({
      where: { status: 'active', badge: { in: ['bestseller', 'hot'] } },
      include: productInclude,
      take: 12,
      orderBy: { createdAt: 'desc' },
    })
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.id,
      price: row.promoPrice ? Number(row.promoPrice) : Number(row.sellingPrice),
      originalPrice: row.promoPrice ? Number(row.sellingPrice) : undefined,
      category: catalogCategoryToIconKey(row.category),
      categorySlug: catalogCategoryToSlug(row.category),
      imageUrl: row.images[0]?.url,
      badge: toHomeBadge(row.badge),
      rating: undefined,
      reviewCount: undefined,
    }))
  },

  specialDeals: async () => {
    const rows = await prisma.product.findMany({
      where: { status: 'active', badge: 'sale', promoPrice: { not: null } },
      include: productInclude,
      take: 12,
      orderBy: { createdAt: 'desc' },
    })
    return rows.map((row) => {
      const price = Number(row.promoPrice)
      const originalPrice = Number(row.sellingPrice)
      const discountPercent = originalPrice > 0 ? Math.round(((originalPrice - price) / originalPrice) * 100) : 0
      const soldPercent = row.dealStartStock ? Math.round(((row.dealStartStock - row.stock) / row.dealStartStock) * 100) : 0
      return {
        id: row.id,
        name: row.name,
        slug: row.id,
        price,
        originalPrice,
        discountPercent,
        category: catalogCategoryToIconKey(row.category),
        categorySlug: catalogCategoryToSlug(row.category),
        image: row.images[0]?.url,
        stockLeft: row.stock,
        soldPercent: Math.max(0, Math.min(100, soldPercent)),
      }
    })
  },

  recommendations: async () => {
    const rows = await prisma.product.findMany({
      where: { status: 'active', isRecommended: true },
      include: productInclude,
      take: 8,
      orderBy: { createdAt: 'desc' },
    })
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.id,
      price: row.promoPrice ? Number(row.promoPrice) : Number(row.sellingPrice),
      originalPrice: row.promoPrice ? Number(row.sellingPrice) : undefined,
      category: catalogCategoryToIconKey(row.category),
      categorySlug: catalogCategoryToSlug(row.category),
      imageUrl: row.images[0]?.url,
      badge: toHomeBadge(row.badge),
      subtitle: row.brand ?? '',
    }))
  },

  // GET /products/recommended-pc-sets — homepage "คอมเซ็ตแนะนำ" section.
  recommendedPcSets: async () => {
    const rows = await prisma.product.findMany({
      where: { status: 'active', category: { in: ['desktop_pc', 'promo_set'] } },
      include: productInclude,
      take: 12,
      orderBy: { createdAt: 'desc' },
    })
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.id,
      price: row.promoPrice ? Number(row.promoPrice) : Number(row.sellingPrice),
      originalPrice: row.promoPrice ? Number(row.sellingPrice) : undefined,
      category: catalogCategoryToIconKey(row.category),
      categorySlug: catalogCategoryToSlug(row.category),
      imageUrl: row.images[0]?.url,
      badge: toHomeBadge(row.badge),
      rating: undefined,
      reviewCount: undefined,
    }))
  },

  // GET /products/new-arrivals — homepage "สินค้ามาใหม่" section.
  newArrivals: async () => {
    const rows = await prisma.product.findMany({
      where: { status: 'active' },
      include: productInclude,
      take: 12,
      orderBy: { createdAt: 'desc' },
    })
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.id,
      price: row.promoPrice ? Number(row.promoPrice) : Number(row.sellingPrice),
      originalPrice: row.promoPrice ? Number(row.sellingPrice) : undefined,
      category: catalogCategoryToIconKey(row.category),
      categorySlug: catalogCategoryToSlug(row.category),
      imageUrl: row.images[0]?.url,
      badge: toHomeBadge(row.badge),
      rating: undefined,
      reviewCount: undefined,
    }))
  },
}
