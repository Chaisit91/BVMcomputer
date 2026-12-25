// One-off: turn collected promo PC sets (JSON from the browser) into promo_set products.
//   npx ts-node --transpile-only scripts/import/importPromoSets.ts <file.json>           dry run
//   npx ts-node --transpile-only scripts/import/importPromoSets.ts <file.json> --apply   write
// Each set's parts are matched to the shop's own products by name; anything not in the shop
// (integrated graphics, monitors, unmatched parts) is kept as an extra part line instead.
import 'dotenv/config'
import fs from 'fs'
import path from 'path'
import { prisma } from '../../src/lib/prisma'
import { uploadImage } from '../../src/utils/uploadImage'

type RawSet = {
  id: number
  name: string
  priceSale: number
  priceBefore: number
  stock: number
  summaryHtml: string
  pictures: string[]
  parts: { slot: string; items: string[] }[]
}

const file = process.argv[2]
const apply = process.argv.includes('--apply')
if (!file) throw new Error('usage: importPromoSets.ts <file.json> [--apply]')

// Source slot -> our set slot and the product categories that can fill it.
const SLOTS: Record<string, { slot: string; categories: string[]; label: string }> = {
  CPU: { slot: 'cpu', categories: ['cpu'], label: 'CPU' },
  Mainboard: { slot: 'motherboard', categories: ['motherboard'], label: 'เมนบอร์ด' },
  'Graphic card': { slot: 'gpu', categories: ['gpu'], label: 'การ์ดจอ' },
  Memory: { slot: 'ram', categories: ['ram'], label: 'แรม' },
  Storage: { slot: 'storage', categories: ['storage'], label: 'SSD/HDD' },
  'Power Supply': { slot: 'psu', categories: ['psu'], label: 'PSU' },
  Case: { slot: 'case', categories: ['case'], label: 'เคส' },
  'Cooling System': { slot: 'cooling', categories: ['air_cooler', 'liquid_cooler'], label: 'ชุดระบายความร้อน' },
}
const EXTRA_ONLY: Record<string, string> = { Monitor: 'จอมอนิเตอร์' }

const NOISE = new Set(['1y', '2y', '3y', '5y', '7y', '10y', 'lt', 'mpk', 'tray', 'box', 'read', 'write', 'mb/s', 'mbs', 'm.2', 'the', '-', '+'])
const tokens = (s: string) =>
  s
    .toLowerCase()
    .replace(/[™®]/g, '')
    .replace(/\+/g, '+ ')
    .replace(/[\u0E00-\u0E7F]+/g, ' ') // Thai category words in our names
    .replace(/[(),|/\[\]]/g, ' ')
    .split(/\s+/)
    .map((t) => t.replace(/^[-.:]+|[-.:]+$/g, ''))
    .filter((t) => t && !NOISE.has(t))

const cleanItem = (s: string) =>
  s
    .replace(/\|.*$/, '')
    .replace(/[™®]/g, '')
    .replace(/Read\s*\(?\s*[\d,.]+\s*MB\/s\s*\)?/gi, '')
    .replace(/\((?:[^()]*ADMIN[^()]*)\)/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
const isIntegratedGpu = (s: string) => /onboard|radeon graphics|uhd graphics|intel graphics|iris|integrated/i.test(s)
const stripCode = (name: string) => name.replace(/^DEC\d+[A-Z]*-[A-Z0-9-]*?\d+\s+/i, '').trim()
const htmlText = (html: string) =>
  html
    .replace(/<\/li>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean)

async function main() {
  const { sets } = JSON.parse(fs.readFileSync(file, 'utf8')) as { sets: RawSet[] }
  const products = await prisma.product.findMany({
    where: { status: 'active', category: { in: Object.values(SLOTS).flatMap((s) => s.categories) as any } },
    select: { id: true, name: true, category: true, brand: true },
  })
  const pool = products.map((p) => ({ ...p, toks: new Set(tokens(`${p.brand ?? ''} ${p.name}`)) }))

  // Every word of the set's part name must be in the product's name, except filler words
  // (and clock speeds, which the two sites quote differently: boost vs base).
  const FILLER = new Set(['mag', 'pro', 'oc', 'gaming', 'ln', 'v2', 'intel', 'amd', 'ryzen', 'core', 'ghz'])
  const matchPart = (text: string, categories: string[]) => {
    const want = [...new Set(tokens(text))]
    if (!want.length) return null
    let best: { id: string; name: string; score: number; extra: number; missing: number } | null = null
    for (const p of pool) {
      if (!categories.includes(p.category)) continue
      const missing = want.filter((t) => !p.toks.has(t))
      if (missing.some((t) => !FILLER.has(t) && !/ghz$/.test(t))) continue
      const extra = p.toks.size - (want.length - missing.length)
      if (!best || missing.length < best.missing || (missing.length === best.missing && extra < best.extra))
        best = { id: p.id, name: p.name, score: 1 - missing.length / want.length, extra, missing: missing.length }
    }
    return best
  }

  const existing = new Set((await prisma.product.findMany({ where: { category: 'promo_set' }, select: { name: true } })).map((p) => p.name))
  const usedNames = new Set(existing)
  const stats = { sets: 0, skippedExisting: 0, matched: 0, unmatched: 0, integratedGpu: 0, images: 0 }
  const unmatchedSamples: string[] = []
  const plans: any[] = []
  const fuzzy = new Map<string, number>()

  for (const s of sets) {
    let name = stripCode(s.name)
    if (existing.has(name)) {
      stats.skippedExisting++
      continue
    }
    for (let n = 2; usedNames.has(name); n++) name = `${stripCode(s.name)} (${n})`
    usedNames.add(name)

    const components: Record<string, string> = {}
    const extraParts: { name: string; value: string }[] = []
    let hasGpu = false
    for (const part of s.parts) {
      const text = cleanItem(part.items.join(' '))
      if (!text) continue
      if (EXTRA_ONLY[part.slot]) {
        extraParts.push({ name: EXTRA_ONLY[part.slot], value: text })
        continue
      }
      const map = SLOTS[part.slot]
      if (!map) {
        extraParts.push({ name: part.slot, value: text })
        continue
      }
      if (map.slot === 'gpu' && isIntegratedGpu(text)) {
        stats.integratedGpu++
        extraParts.push({ name: map.label, value: `กราฟิกในตัว (${text})` })
        continue
      }
      const m = matchPart(text, map.categories)
      if (m) {
        if (process.env.DEBUG_MATCH && m.score < 1) fuzzy.set(`${text}  =>  ${m.name}`, (fuzzy.get(`${text}  =>  ${m.name}`) ?? 0) + 1)
        components[map.slot] = m.id
        stats.matched++
        if (map.slot === 'gpu') hasGpu = true
      } else {
        stats.unmatched++
        unmatchedSamples.push(`${part.slot}: ${text}`)
        extraParts.push({ name: map.label, value: text })
        if (map.slot === 'gpu') hasGpu = true
      }
    }

    const summary = htmlText(s.summaryHtml).join(' · ')
    plans.push({
      source: s,
      name,
      components,
      extraParts,
      specSummary: summary,
      usageType: hasGpu ? 'Gaming' : 'Office',
      sellingPrice: Math.max(s.priceBefore, s.priceSale),
      promoPrice: s.priceBefore > s.priceSale ? s.priceSale : null,
      stock: Math.max(0, s.stock || 0),
    })
    stats.sets++
    stats.images += s.pictures.length
  }

  console.log(JSON.stringify(stats))
  if (process.env.DEBUG_MATCH) console.log('fuzzy:\n  ' + [...fuzzy].map(([k, n]) => `${n}x ${k}`).join('\n  '))
  const counts = new Map<string, number>(); for (const u of unmatchedSamples) counts.set(u, (counts.get(u) ?? 0) + 1)
  console.log('unmatched (x count):\n  ' + [...counts].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n}x ${k}`).join('\n  '))
  for (const p of plans.slice(0, 2)) console.log(JSON.stringify({ name: p.name, comps: Object.keys(p.components), extra: p.extraParts, sum: p.specSummary, usage: p.usageType, price: [p.sellingPrice, p.promoPrice] }))
  if (!apply) return

  const stamp = Date.now().toString(36).toUpperCase()
  const created: string[] = []
  const logFile = path.join('prisma/backups', `promo-sets-import-${new Date().toISOString().replace(/[:.]/g, '-')}.json`)
  let i = 0
  for (const p of plans) {
    i++
    const code = `PROMO-${stamp}-${String(i).padStart(3, '0')}`
    const lines = [p.specSummary, ...Object.values(p.extraParts).map((e: any) => `${e.name}: ${e.value}`)].filter(Boolean)
    const product = await prisma.product.create({
      data: {
        category: 'promo_set',
        sku: code,
        name: p.name,
        sellingPrice: p.sellingPrice,
        promoPrice: p.promoPrice,
        stock: p.stock,
        description: lines.join('\n'),
        promoSet: {
          create: {
            code,
            specSummary: p.specSummary,
            usageType: p.usageType,
            parts: { create: Object.entries(p.components).map(([slot, productId]) => ({ slot: slot as any, productId: productId as string })) },
            extraParts: { create: p.extraParts },
          },
        },
      },
    })
    created.push(product.id)
    fs.writeFileSync(logFile, JSON.stringify(created))

    let order = 0
    for (const url of p.source.pictures as string[]) {
      try {
        const res = await fetch(url)
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const buf = Buffer.from(await res.arrayBuffer())
        const type = res.headers.get('content-type') || 'image/jpeg'
        const ext = type.includes('png') ? 'png' : type.includes('webp') ? 'webp' : 'jpg'
        const publicUrl = await uploadImage(`product-images/${product.id}-${Date.now()}-${order}.${ext}`, buf, type)
        await prisma.productImage.create({ data: { productId: product.id, url: publicUrl, altText: p.name, sortOrder: order, isPrimary: order === 0 } })
        order++
      } catch (e) {
        console.warn(`image failed for ${p.name}: ${(e as Error).message}`)
      }
    }
    if (i % 20 === 0) console.log(`${i}/${plans.length}`)
  }
  console.log(`done: ${created.length} sets created; log ${logFile}`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
