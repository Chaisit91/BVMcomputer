import { prisma } from '../../lib/prisma'
import { SHOP_PART_CATEGORIES, categoriesOfSlot, slotOf, type ShopPartCategory } from '../compatibility/categories'

// The shop's PC-builder stock as the advisor model reads it: every active
// product of every builder slot, with its price, stock and filled-in specs,
// straight from the database. One line per product, grouped by slot.
//
// The text sits in the cached system prompt (advisor.service.ts), so it must be
// byte-for-byte stable while the stock is unchanged: products are ordered by id
// and specs by the admin's field order.

/** Values admins enter for "no data" — leave them out rather than show the model a fake spec. */
const NO_DATA = /^\s*(-+|n\/?a|none|ไม่มี(ข้อมูล)?)?\s*$/i

const select = {
  id: true,
  name: true,
  brand: true,
  category: true,
  sellingPrice: true,
  promoPrice: true,
  stock: true,
  cpu: {
    select: {
      series: true, socket: true, cores: true, threads: true, baseFrequencyGhz: true,
      maxTurboFrequencyGhz: true, l3CacheMb: true, graphics: true, tdpWatts: true,
    },
  },
  gpu: { select: { series: true, model: true, memorySize: true } },
  specValues: {
    select: { value: true, field: { select: { label: true, unit: true, sortOrder: true } } },
  },
} as const

export interface AdvisorStock {
  /** The prompt text: one section per slot, one line per product. */
  text: string
  /** Product ids by slot — what a proposal may contain. */
  idsBySlot: Record<ShopPartCategory, Set<string>>
  /** Price (baht, promo price when set) and units in stock of every listed product, by id. */
  products: Map<string, { price: number; stock: number }>
}

const CACHE_MS = 60_000
let cached: { at: number; stock: AdvisorStock } | undefined

export async function loadAdvisorStock(): Promise<AdvisorStock> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.stock

  const rows = await prisma.product.findMany({
    where: { status: 'active', category: { in: SHOP_PART_CATEGORIES.flatMap(categoriesOfSlot) } },
    select,
    orderBy: { id: 'asc' },
  })

  const lines: Record<ShopPartCategory, string[]> = Object.fromEntries(SHOP_PART_CATEGORIES.map((s) => [s, []])) as never
  const idsBySlot: Record<ShopPartCategory, Set<string>> = Object.fromEntries(
    SHOP_PART_CATEGORIES.map((s) => [s, new Set<string>()]),
  ) as never
  const products = new Map<string, { price: number; stock: number }>()

  for (const row of rows) {
    const slot = slotOf(row.category)
    if (!slot) continue
    const price = Number(row.promoPrice ?? row.sellingPrice)
    const facts: string[] = []
    if (row.category === 'air_cooler') facts.push('ประเภท: ซิงค์ลม')
    if (row.category === 'liquid_cooler') facts.push('ประเภท: ชุดน้ำ')
    if (row.cpu) {
      const c = row.cpu
      facts.push(
        `Series: ${c.series}`, `Socket: ${c.socket}`, `Cores/Threads: ${c.cores}/${c.threads}`,
        `Clock: ${Number(c.baseFrequencyGhz)}-${Number(c.maxTurboFrequencyGhz)} GHz`,
        `L3: ${Number(c.l3CacheMb)} MB`, `Graphics: ${c.graphics || 'ไม่มี'}`, `TDP: ${c.tdpWatts} W`,
      )
    }
    if (row.gpu) facts.push(`GPU: ${row.gpu.series} ${row.gpu.model}`, `VRAM: ${row.gpu.memorySize}`)
    for (const v of [...row.specValues].sort((a, b) => a.field.sortOrder - b.field.sortOrder)) {
      const value = v.value.replace(/\s+/g, ' ').trim()
      if (NO_DATA.test(value)) continue
      facts.push(`${v.field.label}: ${value}${v.field.unit && !value.endsWith(v.field.unit) ? ` ${v.field.unit}` : ''}`)
    }
    const name = row.name.replace(/\s+/g, ' ').trim()
    lines[slot].push(`- id=${row.id} | ${name} | ${price.toLocaleString('en-US')} บาท | สต็อก ${row.stock} | ${[...new Set(facts)].join('; ')}`)
    idsBySlot[slot].add(row.id)
    products.set(row.id, { price, stock: row.stock })
  }

  const text = SHOP_PART_CATEGORIES.map((slot) =>
    `## ${slot}\n${lines[slot].length ? lines[slot].join('\n') : '(ไม่มีสินค้า)'}`,
  ).join('\n\n')

  const stock = { text, idsBySlot, products }
  cached = { at: Date.now(), stock }
  return stock
}
