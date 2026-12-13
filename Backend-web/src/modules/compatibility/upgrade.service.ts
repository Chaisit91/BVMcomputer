import { z } from 'zod'
import { ValidationError } from '../../lib/errors'
import { prisma } from '../../lib/prisma'
import type { Prisma } from '../../../generated/prisma'
import { SHOP_PART_CATEGORIES, categoriesOfSlot, type ShopPartCategory } from './categories'
import { loadPartFacts, type PartFacts } from './partFacts'
import { checkBuild, overallStatus, type RuleCheck } from './rules'

// POST /api/public/upgrade/analyze — the storefront's upgrade advisor
// (frontendweb/src/services/upgrade/aiService.ts). Takes the customer's current
// parts + chosen upgrades as shop product IDs, checks the resulting build with
// the compatibility rules (rules.ts, specs read from the database), and answers
// in the storefront's UpgradeAnalysisResult shape (frontendweb/src/types/upgrade.ts).
// Only product IDs are trusted from the request.

const productRef = z.object({ productId: z.string().trim().min(1).max(200) }).passthrough()
const selection = z.partialRecord(z.enum(SHOP_PART_CATEGORIES), productRef)

export const upgradeAnalysisRequestSchema = z.object({
  currentSpec: selection.default({}),
  upgrades: selection.default({}),
  unknownParts: z.array(z.enum(SHOP_PART_CATEGORIES)).max(8).default([]),
  budget: z.string().max(100).default(''),
  usage: z.string().max(100).default(''),
  games: z.string().max(500).default(''),
}).passthrough()

type CompatibilityStatus = 'compatible' | 'warning' | 'incompatible'

interface CompatibilityCheck {
  id: string
  title: string
  detail: string
  status: CompatibilityStatus
  components: ShopPartCategory[]
  fix?: string
}

interface UpgradeProduct {
  productId: string
  name: string
  brand: string
  sku: string
  price: number
  category: ShopPartCategory
  image?: string
  specifications: string[]
}

interface UpgradeRecommendation {
  category: ShopPartCategory
  tier: 'primary' | 'sequential' | 'skip'
  product: UpgradeProduct
  label: string
  reasons: string[]
}

const LABELS: Record<ShopPartCategory, string> = {
  cpu: 'CPU', gpu: 'GPU', motherboard: 'Mainboard', ram: 'RAM',
  storage: 'Storage', psu: 'PSU', case: 'Case', cooling: 'CPU Cooler',
}

// Same wording/ordering as the in-browser fallback (mockUpgradeAnalysis.ts), so
// switching between the two doesn't change how the page reads.
const REASONS: Record<ShopPartCategory, string[]> = {
  cpu: ['เพิ่มประสิทธิภาพการประมวลผล', 'ลดปัญหาคอขวดกับการ์ดจอ'],
  gpu: ['เพิ่มประสิทธิภาพการเล่นเกมและกราฟิก'],
  motherboard: ['รองรับ CPU และแรมในชุดนี้'],
  ram: ['เพิ่มความลื่นไหลเมื่อเปิดหลายโปรแกรม', 'รองรับ Mainboard ในชุดนี้'],
  storage: ['โหลดเกมและโปรแกรมได้เร็วขึ้น'],
  psu: ['จ่ายไฟเพียงพอสำหรับการ์ดจอในชุดนี้', 'เพิ่มความเสถียรของระบบ'],
  case: ['รองรับเมนบอร์ดในชุดนี้', 'ช่วยระบายอากาศได้ดีขึ้น'],
  cooling: ['รองรับซ็อกเก็ต CPU ในชุดนี้', 'ช่วยให้ CPU ทำงานได้เต็มประสิทธิภาพ'],
}
const DEFAULT_PRIMARY: ShopPartCategory[] = ['cpu', 'ram', 'cooling']
const DEFAULT_SEQUENTIAL: ShopPartCategory[] = ['gpu', 'psu']
const PRIMARY_LABELS = ['แนะนำที่สุด', 'คุ้มค่า', 'เสริมระบบ']
const MAX_PRIMARY = 3

const productSelect = {
  id: true, name: true, brand: true, sku: true, category: true,
  sellingPrice: true, promoPrice: true, stock: true, badge: true,
  images: { orderBy: [{ isPrimary: 'desc' as const }, { sortOrder: 'asc' as const }], take: 1, select: { url: true } },
  specValues: { take: 3, where: { value: { not: '' } }, orderBy: { field: { sortOrder: 'asc' as const } }, select: { value: true } },
} satisfies Prisma.ProductSelect
type ShopProduct = Prisma.ProductGetPayload<{ select: typeof productSelect }>

const findProducts = (where: Prisma.ProductWhereInput) => prisma.product.findMany({ where, select: productSelect })
const priceOf = (p: ShopProduct) => Number(p.promoPrice ?? p.sellingPrice)

function toUpgradeProduct(p: ShopProduct, category: ShopPartCategory): UpgradeProduct {
  return {
    productId: p.id,
    name: p.name.trim(),
    brand: (p.brand ?? '').trim(),
    sku: p.sku,
    price: priceOf(p),
    category,
    image: p.images[0]?.url || undefined,
    specifications: p.specValues.map((v) => v.value.trim()).filter(Boolean),
  }
}

const toStatus = { pass: 'compatible', fail: 'incompatible', unknown: 'warning' } as const

function toCheck(c: RuleCheck): CompatibilityCheck {
  return { id: c.code, title: c.title, detail: c.detail, status: toStatus[c.status], components: c.parts, fix: c.fix }
}

type Build = Partial<Record<ShopPartCategory, PartFacts>>

export async function analyzeUpgrade(body: unknown) {
  const parsed = upgradeAnalysisRequestSchema.safeParse(body)
  if (!parsed.success) throw new ValidationError(parsed.error.issues.map((i) => i.message).join(', '))
  const request = parsed.data

  // The build being analysed: each chosen upgrade replaces the current part in its category.
  const finalIds: Partial<Record<ShopPartCategory, string>> = {}
  for (const key of SHOP_PART_CATEGORIES) {
    const ref = request.upgrades[key] ?? request.currentSpec[key]
    if (ref) finalIds[key] = ref.productId
  }
  const currentIds = Object.values(request.currentSpec).map((ref) => ref!.productId)
  const ids = [...new Set([...Object.values(finalIds), ...currentIds])]
  const [rows, facts] = await Promise.all([findProducts({ id: { in: ids } }), loadPartFacts({ id: { in: ids } })])
  const byId = new Map(rows.map((row) => [row.id, row]))
  const factsById = new Map(facts.map((f) => [f.id, f]))

  const build: Build = {}
  for (const key of SHOP_PART_CATEGORIES) {
    const part = finalIds[key] ? factsById.get(finalIds[key]!) : undefined
    if (part && part.category === key) build[key] = part
  }

  const ruleChecks = checkBuild(build)
  const checks: CompatibilityCheck[] = ruleChecks.map(toCheck)
  if (request.unknownParts.length) {
    const names = request.unknownParts.map((key) => LABELS[key]).join(', ')
    checks.push({
      id: 'unknown-parts',
      title: 'ข้อมูลชุดปัจจุบันยังไม่ครบ',
      detail: `ไม่ได้ระบุ ${names} จึงตรวจบางข้อที่เกี่ยวข้องไม่ได้`,
      status: 'warning',
      components: request.unknownParts,
      fix: 'ระบุรุ่นอุปกรณ์ให้ครบ หรือสอบถามแอดมินเพื่อยืนยัน',
    })
  }

  const problems = checks.filter((c) => c.status === 'incompatible')
  const warnings = checks.filter((c) => c.status === 'warning')
  const score = Math.max(0, 100 - problems.length * 25 - warnings.length * 5)

  // ---- recommendations: active shop products that pass the rules in this build ----
  const used = new Set<ShopPartCategory>()
  const recommendations: UpgradeRecommendation[] = []

  const pick = async (key: ShopPartCategory, mustFix: boolean): Promise<UpgradeProduct | undefined> => {
    const inBuild = build[key] ? byId.get(build[key]!.id) : undefined
    const excluded = [inBuild?.id, request.currentSpec[key]?.productId].filter((id): id is string => Boolean(id))
    const where = { category: { in: categoriesOfSlot(key) }, status: 'active' as const, id: { notIn: excluded } }
    const [pool, poolFacts] = await Promise.all([findProducts(where), loadPartFacts(where)])
    const poolFactsById = new Map(poolFacts.map((f) => [f.id, f]))
    const ranked = pool
      .filter((p) => mustFix || !inBuild || priceOf(p) > priceOf(inBuild))
      .sort((a, b) => {
        if ((a.stock > 0) !== (b.stock > 0)) return a.stock > 0 ? -1 : 1
        if (Boolean(a.badge) !== Boolean(b.badge)) return a.badge ? -1 : 1
        return priceOf(a) - priceOf(b)
      })
    let fallback: ShopProduct | undefined
    for (const candidate of ranked) {
      const status = overallStatus(checkBuild({ ...build, [key]: poolFactsById.get(candidate.id) }))
      if (status === 'pass' || status === null) return toUpgradeProduct(candidate, key)
      if (status === 'unknown') fallback ??= candidate
    }
    return fallback ? toUpgradeProduct(fallback, key) : undefined
  }

  const primaryCount = () => recommendations.filter((r) => r.tier === 'primary').length

  for (const c of ruleChecks.filter((check) => check.status === 'fail')) {
    const key = c.replace
    if (!key || used.has(key)) continue
    used.add(key)
    const product = await pick(key, true)
    if (!product) continue
    recommendations.push({ category: key, tier: 'primary', product, label: 'แก้ปัญหาที่พบ', reasons: [c.fix ?? c.detail, ...REASONS[key].slice(0, 1)] })
  }

  for (const key of DEFAULT_PRIMARY) {
    if (primaryCount() >= MAX_PRIMARY || used.has(key)) continue
    used.add(key)
    const product = await pick(key, false)
    if (product) recommendations.push({ category: key, tier: 'primary', product, label: PRIMARY_LABELS[primaryCount()] ?? 'แนะนำ', reasons: REASONS[key] })
  }

  for (const key of DEFAULT_SEQUENTIAL) {
    if (used.has(key)) continue
    used.add(key)
    const product = await pick(key, false)
    if (product) recommendations.push({ category: key, tier: 'sequential', product, label: 'อัปเกรดลำดับถัดไป', reasons: REASONS[key] })
  }

  for (const key of ['storage', 'case', 'motherboard'] as ShopPartCategory[]) {
    const current = request.currentSpec[key] ? byId.get(request.currentSpec[key]!.productId) : undefined
    if (!current || used.has(key) || request.upgrades[key]) continue
    recommendations.push({ category: key, tier: 'skip', product: toUpgradeProduct(current, key), label: 'ยังไม่จำเป็น', reasons: ['สเปคปัจจุบันยังเพียงพอสำหรับการใช้งาน'] })
  }

  let insight: string
  if (problems.length > 0) {
    insight = `พบปัญหาความเข้ากันได้ ${problems.length} จุด — ${problems[0].title}: ${problems[0].fix ?? problems[0].detail} ควรแก้ไขก่อนสั่งซื้อ`
  } else if (warnings.length > 0) {
    insight = `ไม่พบข้อขัดแย้ง แต่มี ${warnings.length} ข้อที่ข้อมูลยังไม่พอจะยืนยัน — ${warnings[0].title}${warnings[0].fix ? ` (${warnings[0].fix})` : ''}`
  } else {
    insight = 'ชิ้นส่วนทั้งหมดในชุดนี้ผ่านกฎที่ตรวจได้จากข้อมูลสเปค พร้อมสรุปรายการอัปเกรดได้'
  }

  return {
    source: 'rules' as const,
    score,
    maxScore: 100,
    checks,
    insight,
    recommendations,
    analyzedAt: new Date().toISOString(),
  }
}
