import { prisma } from '../../lib/prisma'
import { catalogCategoryToIconKey, catalogCategoryToSlug, slugToCatalogCategory } from '../../lib/catalogSlug'
import { formatClockRange, formatMb, formatWarrantyMonths, formatWatts } from '../../lib/formatSpec'
import { toCategoryBadge, toHomeBadge } from '../../lib/publicBadge'
import { SPEC_CATALOG } from '../../lib/specCatalog'
import { parseSocketList } from '../compatibility/partFacts'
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

const bundleParts = { include: { product: { select: { name: true, brand: true } } } }

// Only the category's own table is joined: each extra one is another round trip to the database.
// (`undefined` leaves a relation out while keeping one row type for every category.)
function subtypeInclude(category: CatalogCategory) {
  const own = (key: CatalogCategory) => (category === key ? true : undefined) as true
  return {
    cpu: own('cpu'),
    gpu: own('gpu'),
    ram: own('ram'),
    desktopPc: (category === 'desktop_pc' ? { include: { components: bundleParts } } : undefined) as { include: { components: typeof bundleParts } },
    promoSet: (category === 'promo_set' ? { include: { parts: bundleParts, extraParts: true } } : undefined) as { include: { parts: typeof bundleParts; extraParts: true } },
  }
}

function findRawByCategory(category: CatalogCategory) {
  return prisma.product.findMany({
    where: { category, status: 'active' },
    include: { ...productInclude, ...subtypeInclude(category) },
    orderBy: { createdAt: 'desc' },
  })
}

// Parts the shop doesn't sell on their own are kept as text (label + name), so they still show on the set.
function bundleComponents(parts: { slot: PartCategory; product: { name: string; brand: string | null } }[], extras: { name: string; value: string }[] = []) {
  const bySlot = Object.fromEntries(parts.map((p) => [p.slot, p.product]))
  const cpu = bySlot.cpu
  const extra = (label: string) => extras.find((part) => part.name.trim() === label)?.value.trim()
  return {
    cpuPlatform: cpu?.brand === 'AMD' ? 'AMD' : 'Intel',
    cpu: cpu?.name ?? '',
    gpu: bySlot.gpu?.name ?? extra('การ์ดจอ') ?? 'กราฟิกในตัว CPU',
    ram: bySlot.ram?.name ?? extra('แรม') ?? '',
  }
}

// One function per category, each returning the exact shape its
// frontendweb/src/data/<category>Products.ts type expects.
// Air and liquid CPU coolers share the storefront's cooling card shape. `socket`
// lists every CPU socket the cooler fits, from its multi-line CPU Socket spec
// ("Intel® LGA-1700\nAMD AM5" -> "LGA1700, AM5").
function cpuCooler(row: any) {
  const specs = specMap(row)
  return {
    ...commonFields(row),
    socket: parseSocketList(specs.cpuSocket).join(', '),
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
    ...bundleComponents(row.promoSet.parts, row.promoSet.extraParts),
  }),
}

// Seconds until the next 00:00 in Thailand (UTC+7, no daylight saving).
export function secondsToThaiMidnight(now = Date.now()) {
  const day = 86_400_000
  const thaiNow = now + 7 * 3_600_000
  return Math.ceil((day - (thaiNow % day)) / 1000)
}

// ---- homepage lists: admin badges first, then filled from real data ----

const HOME_LIST_SIZE = 12
type HomeRow = Awaited<ReturnType<typeof findHomeRows>>[number]

function findHomeRows(where: Record<string, unknown>, take?: number) {
  return prisma.product.findMany({
    where: { status: 'active', stock: { gt: 0 }, images: { some: {} }, ...where },
    include: productInclude,
    orderBy: { createdAt: 'desc' },
    ...(take ? { take } : {}),
  })
}

const soldCount = (row: HomeRow) => row.orderLineItems.reduce((sum, line) => sum + line.quantity, 0)
const discountRatio = (row: HomeRow) =>
  row.promoPrice && Number(row.sellingPrice) > 0 ? 1 - Number(row.promoPrice) / Number(row.sellingPrice) : 0

// Takes rows in the given order, but one category at a time in turn, so a list isn't all graphics cards.
function mixCategories(rows: HomeRow[], limit: number) {
  const byCategory = new Map<string, HomeRow[]>()
  for (const row of rows) byCategory.set(row.category, [...(byCategory.get(row.category) ?? []), row])
  const queues = [...byCategory.values()]
  const out: HomeRow[] = []
  while (out.length < limit && queues.some((q) => q.length)) for (const q of queues) if (q.length && out.length < limit) out.push(q.shift()!)
  return out
}

// `first` (admin-picked) stays on top in its own order; the rest of the list comes from `fill`.
function topUp(first: HomeRow[], fill: HomeRow[], limit = HOME_LIST_SIZE) {
  const taken = new Set(first.map((r) => r.id))
  return [...first.slice(0, limit), ...mixCategories(fill.filter((r) => !taken.has(r.id)), Math.max(0, limit - first.length))]
}

function homeCard(row: HomeRow) {
  return {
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
  }
}

const CATEGORY_WORDS: [CatalogCategory[], string[]][] = [
  [['cpu'], ['cpu', 'ซีพียู', 'หน่วยประมวลผล']],
  [['gpu'], ['gpu', 'vga', 'การ์ดจอ', 'การ์ดแสดงผล']],
  [['motherboard'], ['motherboard', 'mainboard', 'เมนบอร์ด', 'มาเธอร์บอร์ด']],
  [['ram'], ['ram', 'แรม', 'หน่วยความจำ']],
  [['storage'], ['ssd', 'hdd', 'storage', 'harddisk', 'ฮาร์ดดิสก์', 'สตอเรจ', 'เอสเอสดี']],
  [['psu'], ['psu', 'พาวเวอร์ซัพพลาย', 'พาวเวอร์', 'เพาเวอร์ซัพพลาย', 'อุปกรณ์จ่ายไฟ']],
  [['case'], ['case', 'เคส']],
  [['cooling'], ['fan', 'พัดลม', 'พัดลมเคส']],
  [['air_cooler'], ['ซิงค์ลม', 'ฮีตซิงก์']],
  [['liquid_cooler'], ['ชุดน้ำ', 'ชุดน้ำปิด', 'aio']],
  [['air_cooler', 'liquid_cooler'], ['cooler', 'ชุดระบายความร้อน']],
  [['promo_set', 'desktop_pc'], ['คอมเซ็ต', 'คอมเซต', 'คอมประกอบ']],
]
const categoriesNamed = (word: string) => CATEGORY_WORDS.filter(([, names]) => names.includes(word.toLowerCase())).flatMap(([categories]) => categories)

/** Units ordered per product, most first; cancelled orders don't count. */
async function mostOrdered(take: number) {
  const rows = await prisma.orderLineItem.groupBy({
    by: ['productId'],
    where: { productId: { not: null }, product: { status: 'active' }, order: { status: { not: 'cancelled' } } },
    _sum: { quantity: true },
    orderBy: { _sum: { quantity: 'desc' } },
    take,
  })
  return rows.map((row) => row.productId!)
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
    const [row, images] = await Promise.all([
      prisma.product.findFirst({
        where: { id, category, status: 'active' },
        include: { ...productInclude, ...subtypeInclude(category) },
      }),
      // Every photo, for the product page's gallery (lists carry only the primary one).
      prisma.productImage.findMany({
        where: { productId: id },
        orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
        select: { url: true },
      }),
    ])
    if (!row) return null
    return { ...transforms[category](row), stock: Math.max(0, row.stock), specSheet: specSheet(row), imageUrls: images.map((image) => image.url) }
  },

  // Every word must be found, in any order, in the name or brand — or be the everyday name of the product's category.
  search: async (query: string) => {
    const words = query.split(/\s+/).filter(Boolean).slice(0, 10)
    const found = await prisma.product.findMany({
      where: {
        status: 'active',
        AND: words.map((word) => {
          // % and _ are wildcards to the database; here they are just characters.
          const contains = word.replace(/[\\%_]/g, '\\$&')
          const categories = categoriesNamed(word)
          return {
            OR: [
              { name: { contains, mode: 'insensitive' as const } },
              { brand: { contains, mode: 'insensitive' as const } },
              ...(categories.length ? [{ category: { in: categories } }] : []),
            ],
          }
        }),
      },
      // Sales are summed by the database below, not by loading every order line of every match.
      include: { specValues: productInclude.specValues, images: productInclude.images },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      take: 500,
    })
    const sales = await prisma.orderLineItem.groupBy({
      by: ['productId'],
      where: { productId: { in: found.map((row) => row.id) }, order: { status: { not: 'cancelled' } } },
      _sum: { quantity: true },
    })
    const soldById = new Map(sales.map((line) => [line.productId, line._sum.quantity ?? 0]))
    // What can be bought first, single parts before whole sets that merely contain them, then what sells.
    const isSet = (row: (typeof found)[number]) => row.category === 'promo_set' || row.category === 'desktop_pc'
    const rows = found
      .map((row) => ({ row, sold: soldById.get(row.id) ?? 0 }))
      .sort((a, b) => Number(b.row.stock > 0) - Number(a.row.stock > 0) || Number(isSet(a.row)) - Number(isSet(b.row)) || b.sold - a.sold)
      .slice(0, 200)
      .map(({ row }) => row)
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
  // "สินค้ายอดนิยม": products the admin marked hot/bestseller, then the most-ordered, then
  // discounted items across categories.
  popular: async () => {
    // The fill candidates only need to be "recent enough to plausibly rank well" — scanning the
    // entire catalog (unbounded) to rank by soldCount/discount got slow once the catalog grew, so
    // this caps the candidate pool instead of fetching every active product with full includes.
    const FILL_CANDIDATE_POOL = 100
    const [picked, ordered, recent] = await Promise.all([
      findHomeRows({ badge: { in: ['bestseller', 'hot'] } }),
      // However long ago they were added, the most-ordered are always candidates.
      mostOrdered(FILL_CANDIDATE_POOL).then((ids) => findHomeRows({ id: { in: ids } })),
      findHomeRows({}, FILL_CANDIDATE_POOL),
    ])
    const fill = [...new Map([...ordered, ...recent].map((row) => [row.id, row])).values()].sort((a, b) => soldCount(b) - soldCount(a) || discountRatio(b) - discountRatio(a))
    return topUp(picked, fill).map(homeCard)
  },

  // "สินค้าขายดี": only products that have really sold, ranked by units ordered (every order
  // except cancelled ones counts) — nothing made up; empty until the first order.
  bestSellers: async () => {
    const rows = await prisma.product.findMany({ where: { id: { in: await mostOrdered(HOME_LIST_SIZE * 2) } }, include: productInclude })
    return rows
      .map((row) => ({ row, sold: soldCount(row) }))
      .filter((r) => r.sold > 0)
      .sort((a, b) => b.sold - a.sold || Number(b.row.createdAt) - Number(a.row.createdAt))
      .slice(0, HOME_LIST_SIZE)
      .map(({ row, sold }) => ({ ...homeCard(row), soldCount: sold }))
  },

  specialDeals: async () => {
    // Admin "sale" picks first, then the biggest discounts in the shop, mixed across categories.
    // Same bounded-candidate-pool reasoning as popular() above — only the most recent 100
    // discounted products are considered as fill, instead of every one that's ever had a promo price.
    const [picked, discounted] = await Promise.all([
      findHomeRows({ badge: 'sale', promoPrice: { not: null } }),
      findHomeRows({ promoPrice: { not: null } }, 100),
    ])
    const rows = topUp(picked, [...discounted].sort((a, b) => discountRatio(b) - discountRatio(a)))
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
        // Deals run per day: the countdown ends at the next midnight, Thai time.
        endsInSeconds: secondsToThaiMidnight(),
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

  // POST /products/cart-check — today's price and stock for what sits in a customer's cart.
  cartCheck: async (ids: string[]) => {
    const rows = await prisma.product.findMany({ where: { id: { in: ids } }, select: { id: true, status: true, stock: true, sellingPrice: true, promoPrice: true } })
    const byId = new Map(rows.map((row) => [row.id, row]))
    return ids.map((id) => {
      const row = byId.get(id)
      // Nothing about a product that isn't on sale, beyond that it isn't.
      if (row?.status !== 'active') return { id, available: false, price: 0, stock: 0 }
      return { id, available: true, price: Number(row.promoPrice ?? row.sellingPrice), stock: Math.max(0, row.stock) }
    })
  },
}
