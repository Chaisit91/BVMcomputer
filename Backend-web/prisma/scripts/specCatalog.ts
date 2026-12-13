// Syncs the SpecField table with src/lib/specCatalog.ts.
//
//   npm run specs:sync               dry run: prints what would change
//   npm run specs:sync -- --apply    writes it
//
// For each part category it:
//   1. creates or updates one SpecField row per catalog entry (label, order);
//   2. fills new fields from old ones where the meaning is the same
//      (CARRY_OVER below), but only for products that have no value in the
//      new field yet, so admin edits are never overwritten;
//   3. deletes every SpecField not in the catalog, with its values.
// Before writing it saves every affected spec value to prisma/backups/.
import fs from 'fs'
import path from 'path'
import { prisma } from '../../src/lib/prisma'
import { SPEC_CATALOG, specFieldsOf } from '../../src/lib/specCatalog'
import type { PartCategory } from '../../generated/prisma'

const apply = process.argv.includes('--apply')

const num = (v: string) => {
  const n = Number(v.trim())
  return Number.isFinite(n) && v.trim() !== '' ? String(n) : null
}
const withUnit = (unit: string, space = false) => (v: string) => {
  const n = num(v)
  return n === null ? v.trim() : `${n}${space ? ' ' : ''}${unit}`
}
const titleCase = (v: string) => v.trim().replace(/\b([A-Z])([A-Z]+)\b/g, (_, a: string, b: string) => a + b.toLowerCase())
const MODULAR: Record<string, string> = { full: 'Full Modular', 'semi-modular': 'Semi Modular', 'non-modular': 'Non Modular' }

type Rule = { from: string[]; format?: (v: string) => string }
// new key <- first non-empty old key, formatted for display.
const CARRY_OVER: Partial<Record<PartCategory, Record<string, Rule>>> = {
  gpu: {
    busStandards: { from: ['pcieInterface', 'interface'] },
    cudaCores: { from: ['cudaCores', 'core_count'], format: (v) => num(v) ?? v },
    boostClock: { from: ['boostClock', 'boost_clock'], format: withUnit('MHz', true) },
    baseClock: { from: ['baseClock', 'base_clock'], format: withUnit('MHz', true) },
  },
  motherboard: {
    socket: { from: ['socket'] },
    chipset: { from: ['chipset'] },
    memorySlots: { from: ['memorySlots', 'memory_slots'], format: (v) => (num(v) ? `${num(v)} x DIMM` : v) },
    memoryType: { from: ['memoryType', 'ram_type'] },
    maxMemory: { from: ['maxMemory', 'memory_max_gb'], format: withUnit('GB') },
    formFactor: { from: ['formFactor', 'form_factor'] },
  },
  ram: {
    capacity: { from: ['capacity', 'capacity_gb'], format: withUnit('GB') },
    speed: { from: ['speed', 'speed_mhz'], format: withUnit('MHz') },
    memoryType: { from: ['memoryType', 'ram_type'] },
    casLatency: { from: ['casLatency', 'cas_latency'], format: (v) => (num(v) ? `CL${num(v)}` : v) },
    spdVoltage: { from: ['voltage'], format: withUnit('V') },
  },
  storage: {
    formFactor: { from: ['formFactor', 'form_factor'] },
    capacity: {
      from: ['capacity', 'capacity_gb'],
      format: (v) => {
        const n = Number(num(v))
        return num(v) === null ? v : n >= 1000 ? `${n / 1000}TB` : `${n}GB`
      },
    },
    interface: { from: ['interface'] },
    readSpeed: { from: ['sequentialRead'] },
    writeSpeed: { from: ['sequentialWrite'] },
    warranty: { from: ['warranty'] },
  },
  psu: {
    energyEfficient: { from: ['certification', 'efficiency_rating'], format: titleCase },
    modular: { from: ['modular'], format: (v) => MODULAR[v.trim().toLowerCase()] ?? v },
    formFactor: { from: ['formFactor', 'form_factor'] },
    continuousPower: { from: ['continuousPower', 'wattage'], format: withUnit('W') },
  },
  case: {
    formFactor: { from: ['formFactor', 'form_factor'] },
    mainboardSupport: { from: ['mbSupport', 'supported_motherboards'] },
    expansionSlots: { from: ['expansion_slots'], format: (v) => num(v) ?? v },
  },
  cooling: {
    fanSize: { from: ['fanSize', 'fan_size_mm'], format: withUnit('mm') },
  },
}

async function main() {
  const categories = Object.keys(SPEC_CATALOG) as PartCategory[]
  const oldFields = await prisma.specField.findMany({
    include: { values: { select: { productId: true, value: true, product: { select: { sku: true, name: true } } } } },
  })

  // ---- plan ----
  const plan = categories.map((category) => {
    const catalog = specFieldsOf(category)
    const keep = new Set(catalog.map((e) => e.key))
    const fields = oldFields.filter((f) => f.category === category)
    const byKey = new Map(fields.map((f) => [f.key, f]))
    const valueOf = new Map<string, Map<string, string>>() // productId -> key -> value
    for (const f of fields) for (const v of f.values) {
      if (!valueOf.has(v.productId)) valueOf.set(v.productId, new Map())
      valueOf.get(v.productId)!.set(f.key, v.value)
    }
    const fills: { productId: string; key: string; value: string }[] = []
    for (const [newKey, rule] of Object.entries(CARRY_OVER[category] ?? {})) {
      for (const [productId, values] of valueOf) {
        const current = keep.has(newKey) && byKey.has(newKey) ? values.get(newKey) : undefined
        // A field the catalog keeps under the same key already holds the admin's value.
        if (current?.trim() && !rule.from.includes(newKey)) continue
        const source = rule.from.map((k) => values.get(k)).find((v) => v?.trim())
        if (!source) continue
        const value = (rule.format ?? ((v: string) => v.trim()))(source)
        if (value !== current) fills.push({ productId, key: newKey, value })
      }
    }
    const drop = fields.filter((f) => !keep.has(f.key))
    return {
      category,
      catalog,
      create: catalog.filter((e) => !byKey.has(e.key)).map((e) => e.key),
      fills,
      drop,
    }
  })

  for (const p of plan) {
    const filled = new Set(p.fills.map((f) => f.key))
    console.log(`\n== ${p.category}: ${p.catalog.length} fields`)
    console.log(`  new fields   : ${p.create.join(', ') || '-'}`)
    console.log(`  carried over : ${[...filled].map((k) => `${k} (${p.fills.filter((f) => f.key === k).length})`).join(', ') || '-'}`)
    console.log(`  deleted      : ${p.drop.map((f) => `${f.key} (${f.values.length})`).join(', ') || '-'}`)
    for (const k of filled) console.log(`    e.g. ${k} = ${JSON.stringify(p.fills.find((f) => f.key === k)!.value)}`)
  }
  const orphan = oldFields.filter((f) => !categories.includes(f.category))
  if (orphan.length) throw new Error(`SpecField rows in unknown categories: ${orphan.map((f) => f.category).join(', ')}`)

  if (!apply) {
    console.log('\nDry run. Re-run with --apply to write.')
    return
  }

  // ---- backup ----
  const dir = path.join(__dirname, '..', 'backups')
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, `spec-values-${new Date().toISOString().replace(/[:.]/g, '-')}.json`)
  fs.writeFileSync(file, JSON.stringify(oldFields.map((f) => ({
    category: f.category, key: f.key, label: f.label, dataType: f.dataType, unit: f.unit, sortOrder: f.sortOrder,
    values: f.values.map((v) => ({ productId: v.productId, sku: v.product.sku, name: v.product.name, value: v.value })),
  })), null, 1))
  console.log(`\nBackup: ${file}`)

  // ---- write ----
  await prisma.$transaction(async (tx) => {
    for (const p of plan) {
      const ids = new Map<string, string>()
      for (const [i, entry] of p.catalog.entries()) {
        const field = await tx.specField.upsert({
          where: { category_key: { category: p.category, key: entry.key } },
          update: { label: entry.label, sortOrder: i, dataType: 'text', unit: null },
          create: { category: p.category, key: entry.key, label: entry.label, sortOrder: i, dataType: 'text' },
        })
        ids.set(entry.key, field.id)
      }
      for (const fill of p.fills) {
        const fieldId = ids.get(fill.key)!
        await tx.productSpecValue.upsert({
          where: { productId_fieldId: { productId: fill.productId, fieldId } },
          update: { value: fill.value },
          create: { productId: fill.productId, fieldId, value: fill.value },
        })
      }
      const dropIds = p.drop.map((f) => f.id)
      if (dropIds.length) {
        await tx.productSpecValue.deleteMany({ where: { fieldId: { in: dropIds } } })
        await tx.specField.deleteMany({ where: { id: { in: dropIds } } })
      }
    }
  }, { timeout: 120_000 })
  console.log('Applied.')
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
