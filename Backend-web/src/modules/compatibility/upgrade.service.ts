import { z } from 'zod'
import { ValidationError } from '../../lib/errors'
import { prisma } from '../../lib/prisma'
import type { Prisma } from '../../../generated/prisma'
import { SHOP_PART_CATEGORIES, categoriesOfSlot, type ShopPartCategory } from './categories'
import { loadPartFacts, type PartFacts } from './partFacts'
import { checkBuild, overallStatus, type RuleCheck } from './rules'
import { askUpgradePlan, askUpgradeSets, type AiUpgradePlan } from './upgradeAi'

// POST /api/public/upgrade/analyze — the storefront's upgrade advisor
// (frontendweb/src/services/upgrade/aiService.ts). Takes the customer's current
// parts + chosen upgrades as shop product IDs, checks the resulting build with
// the compatibility rules (rules.ts, specs read from the database), and answers
// in the storefront's UpgradeAnalysisResult shape (frontendweb/src/types/upgrade.ts).
// Only product IDs are trusted from the request.
//
// Recommendations come from the AI (upgradeAi.ts) held to the customer's own
// budget: every pick is checked here (real in-stock product, passes the rules,
// primary picks fit the budget) and anything that doesn't is dropped or moved to
// "next round". When the AI can't answer, the rule-based picks below are used,
// also within the budget.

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

/**
 * The customer's budget in baht: the number they typed ("15000", "15,000 บาท"), or the top of an
 * older range choice ("5,000 - 10,000 บาท" → 10000). null when there's no positive number.
 */
export function parseBudget(text: string): number | null {
  const numbers = (text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => Number(n.replace(/,/g, ''))).filter((n) => n > 0)
  return numbers.length ? Math.max(...numbers) : null
}

const thb = (n: number) => `${Math.round(n).toLocaleString('en-US')} บาท`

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
  return { id: c.code, title: c.title, detail: c.detail, status: c.skipped ? 'warning' : toStatus[c.status], components: c.parts, fix: c.fix }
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
  const shown = { id: { in: ids }, status: { not: 'inactive' as const } }
  const [rows, facts] = await Promise.all([findProducts(shown), loadPartFacts(shown)])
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

  // ---- budget: what the customer's own picks cost against what they typed ----
  const budget = parseBudget(request.budget)
  const chosenSlots = SHOP_PART_CATEGORIES.filter((key) => request.upgrades[key] && byId.has(request.upgrades[key]!.productId))
  const chosenPrice = (key: ShopPartCategory) => priceOf(byId.get(request.upgrades[key]!.productId)!)
  const chosenTotal = chosenSlots.reduce((sum, key) => sum + chosenPrice(key), 0)
  if (budget && chosenSlots.length) {
    const over = chosenTotal - budget
    checks.push(over > 0
      ? {
          id: 'budget',
          title: 'ชิ้นที่เลือกเกินงบประมาณ',
          detail: `ชิ้นที่เลือกรวม ${thb(chosenTotal)} เกินงบ ${thb(budget)} อยู่ ${thb(over)}`,
          status: 'warning',
          components: chosenSlots,
          fix: 'เลือกรุ่นที่แนะนำในแท็บ “แนะนำหลัก” ซึ่งจัดให้อยู่ในงบแล้ว หรือเพิ่มงบประมาณ',
        }
      : {
          id: 'budget',
          title: 'อยู่ในงบประมาณ',
          detail: `ชิ้นที่เลือกรวม ${thb(chosenTotal)} จากงบ ${thb(budget)} (เหลือ ${thb(-over)})`,
          status: 'compatible',
          components: chosenSlots,
        })
  }

  const problems = checks.filter((c) => c.status === 'incompatible')
  const warnings = checks.filter((c) => c.status === 'warning')
  // Missing shop data isn't the customer's fault: shown as a note, no points off.
  const skippedCount = ruleChecks.filter((c) => c.skipped).length
  const score = Math.max(0, 100 - problems.length * 25 - (warnings.length - skippedCount) * 5)

  // ---- recommendations: the AI's plan, verified; else rule-based picks ----
  const used = new Set<ShopPartCategory>()
  let recommendations: UpgradeRecommendation[] = []
  let source: 'ai' | 'rules' = 'rules'
  let aiInsight: string | undefined

  try {
    const plan = await askUpgradePlan({
      budget,
      usage: request.usage,
      current: Object.fromEntries(Object.entries(request.currentSpec).map(([k, ref]) => [k, ref!.productId])),
      chosen: Object.fromEntries(chosenSlots.map((k) => [k, request.upgrades[k]!.productId])),
      unknownParts: request.unknownParts,
      checks: checks.map((c) => `- [${c.status}] ${c.title}: ${c.detail}`),
    })
    const verified = await verifyAiPlan(plan, { build, ruleChecks, request, byId, budget, chosenSlots, chosenPrice })
    if (verified.some((r) => r.tier !== 'skip')) {
      recommendations = verified
      source = 'ai'
      aiInsight = plan.insight.trim()
    } else {
      console.warn('[upgrade] AI plan had no usable picks; using rule-based picks')
    }
  } catch (error) {
    console.warn('[upgrade] AI plan unavailable; using rule-based picks:', error instanceof Error ? error.message : error)
  }

  if (source === 'rules') {
    // Budget left for one more primary pick in `key`: the budget minus the customer's own picks in
    // other categories and the primary picks made so far. Infinity without a budget.
    const roomFor = (key: ShopPartCategory) => {
      if (!budget) return Infinity
      const primaries = recommendations.filter((r) => r.tier === 'primary')
      const covered = new Set(primaries.map((r) => r.category))
      const own = chosenSlots.filter((k) => k !== key && !covered.has(k)).reduce((sum, k) => sum + chosenPrice(k), 0)
      // Own picks already over the budget: the budget check says so; suggestions then fit the budget by themselves.
      return budget - (own > budget ? 0 : own) - primaries.reduce((sum, r) => sum + r.product.price, 0)
    }

    const pick = async (key: ShopPartCategory, mustFix: boolean, maxPrice = Infinity): Promise<UpgradeProduct | undefined> => {
      const inBuild = build[key] ? byId.get(build[key]!.id) : undefined
      const excluded = [inBuild?.id, request.currentSpec[key]?.productId].filter((id): id is string => Boolean(id))
      const where = { category: { in: categoriesOfSlot(key) }, status: 'active' as const, id: { notIn: excluded } }
      const [pool, poolFacts] = await Promise.all([findProducts(where), loadPartFacts(where)])
      const poolFactsById = new Map(poolFacts.map((f) => [f.id, f]))
      const ranked = pool
        .filter((p) => mustFix || !inBuild || priceOf(p) > priceOf(inBuild))
        .filter((p) => p.stock > 0 && priceOf(p) <= maxPrice)
        .sort((a, b) => {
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
      const product = await pick(key, true, roomFor(key))
      if (!product) continue
      recommendations.push({ category: key, tier: 'primary', product, label: 'แก้ปัญหาที่พบ', reasons: [c.fix ?? c.detail, ...REASONS[key].slice(0, 1)] })
    }

    for (const key of DEFAULT_PRIMARY) {
      if (primaryCount() >= MAX_PRIMARY || used.has(key)) continue
      used.add(key)
      const product = await pick(key, false, roomFor(key))
      if (product) recommendations.push({ category: key, tier: 'primary', product, label: PRIMARY_LABELS[primaryCount()] ?? 'แนะนำ', reasons: REASONS[key] })
    }

    for (const key of DEFAULT_SEQUENTIAL) {
      if (used.has(key)) continue
      used.add(key)
      // "Next round" is another round of about the same size, not anything in the shop.
      const product = await pick(key, false, budget ?? Infinity)
      if (product) recommendations.push({ category: key, tier: 'sequential', product, label: 'อัปเกรดลำดับถัดไป', reasons: REASONS[key] })
    }

    for (const key of ['storage', 'case', 'motherboard'] as ShopPartCategory[]) {
      const current = request.currentSpec[key] ? byId.get(request.currentSpec[key]!.productId) : undefined
      if (!current || used.has(key) || request.upgrades[key]) continue
      recommendations.push({ category: key, tier: 'skip', product: toUpgradeProduct(current, key), label: 'ยังไม่จำเป็น', reasons: ['สเปคปัจจุบันยังเพียงพอสำหรับการใช้งาน'] })
    }

  }

  let insight: string
  if (aiInsight) {
    insight = aiInsight
  } else if (problems.length > 0) {
    insight = `พบปัญหาความเข้ากันได้ ${problems.length} จุด — ${problems[0].title}: ${problems[0].fix ?? problems[0].detail} ควรแก้ไขก่อนสั่งซื้อ`
  } else if (warnings.length > 0) {
    insight = `ไม่พบข้อขัดแย้ง แต่มี ${warnings.length} ข้อที่ข้อมูลยังไม่พอจะยืนยัน — ${warnings[0].title}${warnings[0].fix ? ` (${warnings[0].fix})` : ''}`
  } else {
    insight = 'ชิ้นส่วนทั้งหมดในชุดนี้ผ่านกฎที่ตรวจได้จากข้อมูลสเปค พร้อมสรุปรายการอัปเกรดได้'
  }

  return {
    source,
    budget,
    score,
    maxScore: 100,
    checks,
    insight,
    recommendations,
    analyzedAt: new Date().toISOString(),
  }
}

interface VerifyContext {
  build: Build
  ruleChecks: RuleCheck[]
  request: z.infer<typeof upgradeAnalysisRequestSchema>
  byId: Map<string, ShopProduct>
  budget: number | null
  chosenSlots: ShopPartCategory[]
  chosenPrice: (key: ShopPartCategory) => number
}

type SettleContext = Omit<VerifyContext, 'request' | 'byId'>
type AiPick = { slot: ShopPartCategory; product: ShopProduct; facts: PartFacts; label: string; reasons: string[]; tier: 'primary' | 'sequential'; demoted?: boolean }
type RawPick = { slot: ShopPartCategory; productId: string; label?: string; reasons: string[]; tier?: 'primary' | 'sequential' }

/**
 * AI picks made safe: one per slot, each a real, active, in-stock product of its slot that isn't
 * the customer's current part — except the same RAM kit, which means "add another stick".
 */
async function loadPicks(raw: RawPick[], currentSpec: VerifyContext['request']['currentSpec']): Promise<AiPick[]> {
  const seen = new Set<ShopPartCategory>()
  const wanted = raw.filter((p) => {
    if (seen.has(p.slot) || (p.slot !== 'ram' && p.productId === currentSpec[p.slot]?.productId)) return false
    seen.add(p.slot)
    return true
  })
  const where = { id: { in: wanted.map((p) => p.productId) }, status: 'active' as const, stock: { gt: 0 } }
  const [rows, facts] = await Promise.all([findProducts(where), loadPartFacts(where)])
  const rowById = new Map(rows.map((r) => [r.id, r]))
  const factsById = new Map(facts.map((f) => [f.id, f]))

  const picks: AiPick[] = []
  for (const p of wanted) {
    const product = rowById.get(p.productId)
    const partFacts = factsById.get(p.productId)
    if (!product || !partFacts || !categoriesOfSlot(p.slot).includes(product.category)) continue
    const reasons = p.reasons.map((r) => r.trim()).filter(Boolean).slice(0, 3)
    if (p.slot === 'ram' && p.productId === currentSpec.ram?.productId) {
      reasons.unshift('ใส่เพิ่มอีก 1 แถวคู่กับแรมเดิม (รุ่นเดียวกัน ทำงาน Dual Channel)')
      reasons.splice(3)
    }
    picks.push({ slot: p.slot, product, facts: partFacts, label: p.label?.trim() || 'แนะนำ', reasons, tier: p.tier ?? 'primary' })
  }
  return picks
}

/**
 * Holds a set of picks bought together to the rules and the budget. Applied together they must not
 * add a compatibility failure the build didn't already have (a CPU may count on a new board picked
 * alongside it) and, with the customer's own picks in the other slots, must fit the budget: the last
 * pick that breaks either is taken out, with the reason, until both hold.
 */
function settlePicks(
  picks: AiPick[],
  ctx: SettleContext,
) {
  const { build, ruleChecks, budget, chosenSlots, chosenPrice } = ctx
  const failKey = (c: RuleCheck) => `${c.code}:${c.parts.join(',')}`
  const baseFails = new Set(ruleChecks.filter((c) => c.status === 'fail').map(failKey))
  const withPicks = (list: AiPick[]): Build => ({ ...build, ...Object.fromEntries(list.map((p) => [p.slot, p.facts])) })
  const newFails = (b: Build) => checkBuild(b).filter((c) => c.status === 'fail' && !baseFails.has(failKey(c)))
  // The customer's own picks not replaced count toward the budget — unless they alone already
  // exceed it (the budget check says so), when the picks must fit the budget by themselves.
  const total = (list: AiPick[]) => {
    const covered = new Set(list.map((p) => p.slot))
    const own = chosenSlots.filter((k) => !covered.has(k)).reduce((sum, k) => sum + chosenPrice(k), 0)
    return list.reduce((sum, p) => sum + priceOf(p.product), 0) + (budget && own > budget ? 0 : own)
  }

  let kept = [...picks]
  const removed: AiPick[] = []
  const takeOut = (pick: AiPick, reason: string) => {
    kept = kept.filter((p) => p !== pick)
    removed.push({ ...pick, demoted: true, reasons: [reason, ...pick.reasons].slice(0, 3) })
  }
  for (let guard = 0; guard < 16 && kept.length; guard++) {
    const fail = newFails(withPicks(kept))[0]
    if (fail) {
      const culprit = [...kept].reverse().find((p) => fail.parts.includes(p.slot))
      if (!culprit) break
      takeOut(culprit, `ต้องเปลี่ยน${PART_LABEL_TH[fail.parts.find((k) => k !== culprit.slot) ?? culprit.slot]}ร่วมด้วย จึงจะใช้ได้`)
      continue
    }
    if (budget && total(kept) > budget) {
      takeOut(kept[kept.length - 1], 'เกินงบรอบนี้ แนะนำเป็นการอัปเกรดครั้งถัดไป')
      continue
    }
    break
  }
  const order = (p: AiPick) => picks.findIndex((q) => q.slot === p.slot)
  removed.sort((a, b) => order(a) - order(b))
  return { kept, removed, total: total(kept), fits: (b: Build, p: AiPick) => newFails({ ...b, [p.slot]: p.facts }).length === 0, withPicks }
}

/**
 * The AI's plan, made safe (loadPicks), its primary picks held to the rules and the budget
 * (settlePicks: what doesn't fit moves to "next round"). A "next round" pick of its own must not
 * add a failure to the build after the primary picks, or it is dropped.
 */
async function verifyAiPlan(plan: AiUpgradePlan, ctx: VerifyContext): Promise<UpgradeRecommendation[]> {
  const { request, byId } = ctx
  const picks = await loadPicks(plan.picks, request.currentSpec)
  const settled = settlePicks(picks.filter((p) => p.tier === 'primary'), ctx)
  const afterPrimary = settled.withPicks(settled.kept)
  const nextRound = [...settled.removed, ...picks.filter((p) => p.tier === 'sequential' && settled.fits(afterPrimary, p))]

  const toRec = (p: AiPick, tier: 'primary' | 'sequential'): UpgradeRecommendation => ({
    category: p.slot,
    tier,
    product: toUpgradeProduct(p.product, p.slot),
    label: tier === 'sequential' && p.demoted ? 'อัปเกรดลำดับถัดไป' : p.label,
    reasons: p.reasons.length ? p.reasons : REASONS[p.slot],
  })

  const recs = [...settled.kept.map((p) => toRec(p, 'primary')), ...nextRound.map((p) => toRec(p, 'sequential'))]
  const used = new Set(recs.map((r) => r.category))
  for (const s of plan.skip) {
    const current = request.currentSpec[s.slot] ? byId.get(request.currentSpec[s.slot]!.productId) : undefined
    if (!current || used.has(s.slot)) continue
    used.add(s.slot)
    recs.push({ category: s.slot, tier: 'skip', product: toUpgradeProduct(current, s.slot), label: 'ยังไม่จำเป็น', reasons: [s.reason.trim() || 'สเปคปัจจุบันยังเพียงพอสำหรับการใช้งาน'] })
  }
  return recs
}

// ---- POST /api/public/upgrade/sets: whole upgrade sets for step 2 ----

export interface UpgradeSet {
  id: string
  name: string
  summary: string
  total: number
  items: { category: ShopPartCategory; product: UpgradeProduct; reason: string }[]
}

/**
 * Several ready-made upgrade sets from the AI for the customer's current PC, usage and budget —
 * shown as choices in step 2, where the customer can apply one and then change any part. Each set
 * is checked like the analysis' picks (loadPicks, settlePicks, with nothing chosen yet): a part that
 * doesn't fit the rules or the budget is dropped, and a set left empty, or the same as an earlier
 * one, is not shown. Throws AiServiceError when the AI can't answer — there's no rule-based stand-in.
 */
export async function suggestUpgradeSets(body: unknown): Promise<{ sets: UpgradeSet[]; budget: number | null }> {
  const parsed = upgradeAnalysisRequestSchema.safeParse(body)
  if (!parsed.success) throw new ValidationError(parsed.error.issues.map((i) => i.message).join(', '))
  const request = parsed.data
  const budget = parseBudget(request.budget)

  const currentIds = Object.values(request.currentSpec).map((ref) => ref!.productId)
  const facts = await loadPartFacts({ id: { in: currentIds } })
  const factsById = new Map(facts.map((f) => [f.id, f]))
  const build: Build = {}
  for (const key of SHOP_PART_CATEGORIES) {
    const part = request.currentSpec[key] ? factsById.get(request.currentSpec[key]!.productId) : undefined
    if (part && part.category === key) build[key] = part
  }
  const ruleChecks = checkBuild(build)

  const answer = await askUpgradeSets({
    budget,
    usage: request.usage,
    current: Object.fromEntries(Object.entries(request.currentSpec).map(([k, ref]) => [k, ref!.productId])),
    chosen: {},
    unknownParts: request.unknownParts,
    checks: ruleChecks.map((c) => `- [${c.status}] ${c.title}: ${c.detail}`),
  })

  const sets: UpgradeSet[] = []
  const seenKeys = new Set<string>()
  for (const [i, raw] of answer.sets.entries()) {
    const picks = await loadPicks(raw.picks.map((p) => ({ slot: p.slot, productId: p.productId, reasons: [p.reason] })), request.currentSpec)
    const { kept, total } = settlePicks(picks, { build, ruleChecks, budget, chosenSlots: [], chosenPrice: () => 0 })
    const key = kept.map((p) => p.product.id).sort().join(',')
    if (!kept.length || seenKeys.has(key)) continue
    seenKeys.add(key)
    sets.push({
      id: `set-${i + 1}`,
      name: raw.name.trim() || `ชุดที่ ${sets.length + 1}`,
      summary: raw.summary.trim(),
      total,
      items: kept.map((p) => ({ category: p.slot, product: toUpgradeProduct(p.product, p.slot), reason: p.reasons[0] ?? REASONS[p.slot][0] })),
    })
  }
  return { sets, budget }
}

const PART_LABEL_TH: Record<ShopPartCategory, string> = {
  cpu: 'CPU', gpu: 'การ์ดจอ', motherboard: 'เมนบอร์ด', ram: 'แรม',
  storage: 'สตอเรจ', psu: 'พาวเวอร์ซัพพลาย', case: 'เคส', cooling: 'ชุดระบายความร้อน',
}
