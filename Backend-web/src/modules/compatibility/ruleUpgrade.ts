import type { ShopPartCategory } from './categories'
import type { PartFacts } from './partFacts'
import { cpuScore, gpuScore } from './performance'
import { checkBuild, type Build, type RuleCheck } from './rules'

// Upgrade advice without the AI: which parts to buy this round and next, from the rules, the relative
// performance table and the budget. Pure: the caller loads the shop's products.
//
// Every suggestion is a bundle: the part itself plus whatever has to change with it (a CPU on another
// socket brings a board, maybe RAM), already checked together and priced together. Each accepted bundle
// joins the build before the next is chosen, so what is suggested also fits itself.

export interface PoolPart {
  facts: PartFacts
  price: number
}

export interface RulePick {
  slot: ShopPartCategory
  part: PoolPart
  label: string
  reasons: string[]
  tier: 'primary' | 'sequential'
}

export interface RuleUpgradeInput {
  /** The build being analysed: the customer's parts with their chosen upgrades in place. */
  build: Build
  /** In-stock products per slot. */
  pool: Partial<Record<ShopPartCategory, PoolPart[]>>
  budget: number | null
  usage: string
  /** Slots where the customer chose an upgrade, with its price. Left alone unless nothing else fixes a problem. */
  chosen: Partial<Record<ShopPartCategory, number>>
  /** Slots the customer couldn't name. */
  unknownParts: ShopPartCategory[]
}

type Bundle = { items: { slot: ShopPartCategory; part: PoolPart }[]; cost: number; build: Build; warnings: number }

const MAX_BUNDLE = 4
const MIN_RAM_GB = 16
const GOOD_RAM_GB = 32
// Smaller steps than these are hard to notice.
const CPU_GAIN = 1.15
const GPU_GAIN = 1.25
const BOARD_SHARE = 0.3

const failKey = (c: RuleCheck) => `${c.code}:${c.parts.join(',')}`
const isWarning = (c: RuleCheck) => c.skipped || c.status === 'unknown'

export function usageKind(usage: string): 'gaming' | 'creator' | 'general' {
  if (/gaming|เกม/i.test(usage)) return 'gaming'
  if (/stream|creator|สตรีม|ตัดต่อ|กราฟิก/i.test(usage)) return 'creator'
  if (/work|general|ทำงาน|ทั่วไป/i.test(usage)) return 'general'
  return 'gaming'
}

export function planRuleUpgrade(input: RuleUpgradeInput): RulePick[] {
  const { pool, budget, chosen, unknownParts } = input
  const kind = usageKind(input.usage)
  const picks: RulePick[] = []
  const replaced = new Set<ShopPartCategory>()
  const tried = new Set<string>()
  let build = input.build

  const score = (slot: ShopPartCategory, part: PartFacts | undefined): number | undefined => {
    if (!part) return undefined
    if (slot === 'gpu') return gpuScore(part.name)
    if (slot === 'cpu') {
      const s = cpuScore(part.name)
      return s && (kind === 'gaming' ? s.gaming : kind === 'creator' ? s.multi : (s.gaming + s.multi) / 2)
    }
    return undefined
  }

  /** What is left for one more bundle: the customer's own picks and the earlier primary ones come first. */
  const room = (also?: ShopPartCategory[]) => {
    if (!budget) return Infinity
    const gone = new Set([...replaced, ...(also ?? [])])
    const own = Object.entries(chosen).filter(([slot]) => !gone.has(slot as ShopPartCategory)).reduce((sum, [, price]) => sum + price, 0)
    // Own picks already over the budget: the budget check says so; suggestions then fit the budget by themselves.
    return budget - (own > budget ? 0 : own) - picks.filter((p) => p.tier === 'primary').reduce((sum, p) => sum + p.part.price, 0)
  }

  /** A companion is bought because it has to be, so it mustn't be a step down from what it replaces. */
  const noWorse = (slot: ShopPartCategory, part: PartFacts, than: PartFacts | undefined): boolean => {
    if (!than) return true
    if (slot === 'ram') return (part.ramGb ?? 0) >= Math.max(than.ramGb ?? 0, MIN_RAM_GB)
    if (slot === 'psu') return (part.psuW ?? 0) >= (than.psuW ?? 0)
    if (slot === 'storage') return false
    const now = score(slot, than)
    return now === undefined ? slot !== 'cpu' && slot !== 'gpu' : (score(slot, part) ?? 0) >= now
  }

  /** The cheapest board carries any CPU on paper, but not a strong one at full speed: it gets one in proportion. */
  const goodBoard = (slot: ShopPartCategory, board: PoolPart, items: Bundle['items']): boolean => {
    const cpu = slot === 'motherboard' ? items.find((i) => i.slot === 'cpu')?.part : undefined
    return !cpu || board.price >= cpu.price * BOARD_SHARE
  }

  /** `part` in `slot`, with the cheapest other parts that must change too; null when it can't be made to fit. */
  const bundleFor = (from: Build, slot: ShopPartCategory, part: PoolPart, limit: number, target?: string): Bundle | null => {
    const before = checkBuild(from)
    const known = new Set(before.filter((c) => c.status === 'fail').map(failKey))
    if (target) known.delete(target)
    const warned = new Set(before.filter(isWarning).map(failKey))
    const newFails = (b: Build) => checkBuild(b).filter((c) => c.status === 'fail' && !known.has(failKey(c)))
    const newWarnings = (b: Build) => checkBuild(b).filter((c) => isWarning(c) && !warned.has(failKey(c))).length

    const items = [{ slot, part }]
    let b: Build = { ...from, [slot]: part.facts }
    let cost = part.price
    while (cost <= limit) {
      const fails = newFails(b)
      if (!fails.length) return { items, cost, build: b, warnings: newWarnings(b) }
      if (items.length >= MAX_BUNDLE) return null
      const taken = new Set(items.map((i) => i.slot))
      const free = (key: ShopPartCategory | undefined): key is ShopPartCategory => Boolean(key) && !taken.has(key!) && !replaced.has(key!) && !(key! in chosen)
      const fail = fails.find((f) => f.parts.some(free))
      if (!fail) return null
      const next = [fail.replace, ...fail.parts].filter(free)[0]
      // Fewest problems first, then fewest things to confirm, then the price.
      let best: { part: PoolPart; fails: number; warnings: number } | undefined
      for (const option of pool[next] ?? []) {
        if (cost + option.price > limit || !noWorse(next, option.facts, from[next]) || !goodBoard(next, option, items)) continue
        const tried = { ...b, [next]: option.facts }
        const left = newFails(tried)
        if (left.some((f) => failKey(f) === failKey(fail))) continue
        const found = { part: option, fails: left.length, warnings: newWarnings(tried) }
        if (!best || (found.fails - best.fails || found.warnings - best.warnings || found.part.price - best.part.price) < 0) best = found
      }
      if (!best) return null
      items.push({ slot: next, part: best.part })
      b = { ...b, [next]: best.part.facts }
      cost += best.part.price
    }
    return null
  }

  const accept = (bundle: Bundle, tier: RulePick['tier'], label: string, reasons: string[]) => {
    bundle.items.forEach(({ slot, part }, i) => {
      picks.push({
        slot, part, tier,
        label: i === 0 ? label : 'ต้องเปลี่ยนร่วมกัน',
        reasons: i === 0 ? reasons : [`ชิ้นเดิมใช้ร่วมกับ${bundle.items[0].slot === 'cpu' ? ' CPU ' : SLOT_TH[bundle.items[0].slot]}ที่แนะนำไม่ได้`],
      })
      replaced.add(slot)
    })
    build = bundle.build
  }

  // ---- 1. problems in the build, each with the cheapest way out ----
  const fixProblem = (check: RuleCheck, label: string) => {
    const key = failKey(check)
    const slots = [...new Set([check.replace, ...check.parts])].filter((s): s is ShopPartCategory => Boolean(s) && !replaced.has(s!))
    const options = (allowed: ShopPartCategory[]) => allowed.flatMap((slot) => {
      const limit = room([slot])
      return (pool[slot] ?? [])
        .filter((part) => part.price <= limit && noWorse(slot, part.facts, build[slot]))
        .filter((part) => !checkBuild({ ...build, [slot]: part.facts }).some((c) => failKey(c) === key && c.status !== 'pass'))
        .sort((a, b) => a.price - b.price)
        .slice(0, 25)
        .flatMap((part) => bundleFor(build, slot, part, limit, key) ?? [])
    })
    const mine = options(slots.filter((s) => !(s in chosen)))
    const found = mine.length ? mine : options(slots.filter((s) => s in chosen))
    const best = found.sort((a, b) => a.warnings - b.warnings || a.cost - b.cost)[0]
    if (best) accept(best, 'primary', label, [check.fix ?? check.detail])
  }
  for (let guard = 0; guard < 4; guard++) {
    const fail = checkBuild(build).find((c) => c.status === 'fail' && !c.parts.every((p) => replaced.has(p)) && !tried.has(failKey(c)))
    if (!fail) break
    tried.add(failKey(fail))
    fixProblem(fail, 'แก้ปัญหาที่พบ')
  }
  const weakCooler = checkBuild(build).find((c) => c.code === 'cooler_tdp' && c.status === 'unknown')
  if (weakCooler && !replaced.has('cooling')) fixProblem({ ...weakCooler, parts: ['cooling'] }, 'ระบายความร้อนให้ทัน')

  // ---- 2. what makes the PC faster for this use ----
  const open = (slot: ShopPartCategory) => !replaced.has(slot) && !(slot in chosen) && !unknownParts.includes(slot)

  const faster = (slot: 'cpu' | 'gpu', limit: number): { bundle: Bundle; gain: number | null } | null => {
    const current = build[slot]
    const now = score(slot, current)
    // A part we can't rate: no honest way to say what would be faster.
    if (current && now === undefined) return null
    if (!current && slot === 'cpu') return null
    const least = (now ?? 0) * (slot === 'gpu' ? GPU_GAIN : CPU_GAIN)
    const ranked = (pool[slot] ?? [])
      .map((part) => ({ part, value: part.facts.gpuSpecial ? undefined : score(slot, part.facts) }))
      .filter((c): c is { part: PoolPart; value: number } => c.value !== undefined && c.value >= least && c.part.price <= limit)
      // With a budget: the fastest it buys. Without one: the most speed for the money.
      .sort((a, b) => (budget ? b.value - a.value || a.part.price - b.part.price : b.value / b.part.price - a.value / a.part.price))
    let second: { bundle: Bundle; value: number } | undefined
    for (const { part, value } of ranked) {
      if (second && value < second.value * 0.85) break
      const bundle = bundleFor(build, slot, part, limit)
      if (!bundle) continue
      if (!bundle.warnings) return { bundle, gain: now ? value / now : null }
      second ??= { bundle, value }
    }
    return second ? { bundle: second.bundle, gain: now ? second.value / now : null } : null
  }

  const moreRam = (target: number, limit: number): Bundle | null => {
    const now = build.ram?.ramGb
    if (!now || now >= target) return null
    const options = (pool.ram ?? [])
      .filter((p) => (p.facts.ramGb ?? 0) >= target && p.price <= limit)
      .sort((a, b) => a.price - b.price)
      .slice(0, 25)
      .flatMap((p) => bundleFor(build, 'ram', p, limit) ?? [])
      // Only the RAM itself: nobody changes the board for more memory.
      .filter((b) => b.items.length === 1)
    return options.sort((a, b) => a.warnings - b.warnings || a.cost - b.cost)[0] ?? null
  }

  const step = (slot: ShopPartCategory, tier: RulePick['tier'], limit: number): boolean => {
    if (!open(slot)) return false
    const label = tier === 'sequential' ? 'อัปเกรดลำดับถัดไป' : picks.length ? 'คุ้มค่า' : 'แนะนำที่สุด'
    if (slot === 'ram') {
      const now = build.ram?.ramGb ?? 0
      const bundle = moreRam(now < MIN_RAM_GB ? MIN_RAM_GB : GOOD_RAM_GB, limit)
      if (!bundle) return false
      accept(bundle, tier, label, [`เพิ่มแรมจาก ${now}GB เป็น ${bundle.items[0].part.facts.ramGb}GB`, 'เปิดหลายโปรแกรมพร้อมกันได้ลื่นขึ้น'])
      return true
    }
    if (slot !== 'cpu' && slot !== 'gpu') return false
    const found = faster(slot, limit)
    if (!found) return false
    const what = slot === 'gpu' ? 'การ์ดจอ' : 'CPU'
    const reasons = [found.gain ? `แรงกว่า${what === 'CPU' ? ' CPU ' : what}เดิมราว ${Math.round((found.gain - 1) * 20) * 5}% (ค่าประมาณ)` : 'เพิ่มการ์ดจอให้เครื่องที่ยังไม่มี']
    if (found.bundle.items.length > 1) reasons.push(`ต้องเปลี่ยน${found.bundle.items.slice(1).map((i) => SLOT_TH[i.slot]).join(' และ')}ด้วย รวม ${Math.round(found.bundle.cost).toLocaleString('en-US')} บาท`)
    accept(found.bundle, tier, label, reasons)
    return true
  }

  const order: ShopPartCategory[] = kind === 'gaming' ? ['gpu', 'cpu', 'ram'] : kind === 'creator' ? ['cpu', 'ram', 'gpu'] : ['ram', 'cpu']
  // Too little memory holds everything else back.
  if (build.ram?.ramGb && build.ram.ramGb < MIN_RAM_GB) step('ram', 'primary', room())
  for (const slot of order) step(slot, 'primary', room())

  // ---- 3. next round: one more step, for about the same money again ----
  for (const slot of order) if (step(slot, 'sequential', budget ?? Infinity)) break

  return picks
}

const SLOT_TH: Record<ShopPartCategory, string> = {
  cpu: 'CPU', gpu: 'การ์ดจอ', motherboard: 'เมนบอร์ด', ram: 'แรม',
  storage: 'สตอเรจ', psu: 'พาวเวอร์ซัพพลาย', case: 'เคส', cooling: 'ชุดระบายความร้อน',
}
