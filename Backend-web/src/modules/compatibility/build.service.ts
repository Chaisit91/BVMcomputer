import { z } from 'zod'
import { ValidationError } from '../../lib/errors'
import { PART_LABELS, SHOP_PART_CATEGORIES, categoriesOfSlot, type ShopPartCategory } from './categories'
import { loadPartFacts, type PartFacts } from './partFacts'
import { checkBuild, checksFor, overallStatus, type Build, type RuleCheck } from './rules'

// POST /api/public/build/compatibility — the storefront's PC builder
// (frontendweb BuildCategoryPage). Given the parts picked so far and the step
// being browsed, answers:
//   build:   the rules' verdict on the current selection (issues in Thai)
//   options: a verdict for every active product in that step, as if it
//            replaced the current pick — so the page can mark what fits.
// Everything is read from the database (partFacts.ts, rules.ts).

export const buildCompatibilityRequestSchema = z.object({
  selected: z.partialRecord(z.enum(SHOP_PART_CATEGORIES), z.string().trim().min(1).max(200)).default({}),
  category: z.enum(SHOP_PART_CATEGORIES),
}).strict()

type OptionStatus = 'compatible' | 'warning' | 'incompatible' | 'unchecked'

interface BuildIssue {
  id: string
  status: 'incompatible' | 'warning'
  title: string
  detail: string
  fix?: string
  components: ShopPartCategory[]
}

const optionStatus = { pass: 'compatible', fail: 'incompatible', unknown: 'warning' } as const

/** Shortest useful explanation for a card: the first fail, else the first warning, else what couldn't be checked. */
function optionReason(checks: RuleCheck[]): string | undefined {
  const check = checks.find((c) => c.status === 'fail') ?? checks.find((c) => c.status === 'unknown') ?? checks.find((c) => c.skipped)
  return check ? `${check.title} — ${check.detail}` : undefined
}

const boardFits = (build: Build, board: PartFacts) =>
  !checkBuild({ ...build, motherboard: board }).some((c) => c.status === 'fail' && c.parts.includes('motherboard'))

// The slots a motherboard ties together: picks here can rule out every board in the shop.
const BOARD_PARTNERS: ShopPartCategory[] = ['cpu', 'ram', 'case']

function noBoardDetail(parts: ShopPartCategory[]): string {
  const names = parts.map((key) => PART_LABELS[key]).join(' กับ ')
  return parts.length > 1 ? `ร้านไม่มีเมนบอร์ดที่ใส่ ${names} ที่เลือกไว้พร้อมกันได้` : `ร้านยังไม่มีเมนบอร์ดที่ใส่กับ ${names} รุ่นนี้ได้`
}

export async function checkBuildCompatibility(body: unknown) {
  const parsed = buildCompatibilityRequestSchema.safeParse(body)
  if (!parsed.success) throw new ValidationError(parsed.error.issues.map((i) => i.message).join(', '))
  const { selected, category } = parsed.data

  const pickedRows = await loadPartFacts({ id: { in: Object.values(selected) as string[] }, status: { not: 'inactive' } })
  const build: Build = {}
  for (const key of SHOP_PART_CATEGORIES) {
    const row = pickedRows.find((r) => r.id === selected[key])
    if (row && row.category === key) build[key] = row
  }

  const others = { ...build }
  delete others[category]
  // Before a board is picked, the parts it joins are checked through the boards the shop has.
  const needBoards = !build.motherboard && category !== 'motherboard' && (BOARD_PARTNERS.includes(category) || BOARD_PARTNERS.some((key) => build[key]))
  const [candidates, boards] = await Promise.all([
    loadPartFacts({ category: { in: categoriesOfSlot(category) }, status: 'active' }),
    needBoards || (category === 'motherboard' && !build.motherboard) ? loadPartFacts({ category: 'motherboard', status: 'active' }) : [],
  ])

  // ---- the current selection as a whole ----
  const checks = checkBuild(build)
  const issues: BuildIssue[] = checks
    .filter((c) => c.status !== 'pass')
    .map((c) => ({
      id: `${c.code}:${c.parts.map((key) => build[key]?.id ?? 'none').join(',')}`,
      status: c.status === 'fail' ? 'incompatible' as const : 'warning' as const,
      title: c.title,
      detail: c.detail,
      fix: c.fix,
      components: c.parts,
    }))
  if (!build.motherboard && boards.length) {
    const partners = BOARD_PARTNERS.filter((key) => build[key])
    if (partners.length && !boards.some((board) => boardFits(build, board))) {
      // Name only the parts to blame: one on its own, else the first pair, else all.
      const clash = (keys: ShopPartCategory[]) => !boards.some((board) => boardFits(Object.fromEntries(keys.map((key) => [key, build[key]])), board))
      const pairs = partners.flatMap((a, i) => partners.slice(i + 1).map((b) => [a, b]))
      const components = [...partners.map((key) => [key]), ...pairs].find(clash) ?? partners
      issues.push({
        id: `no_board:${components.map((key) => build[key]!.id).join(',')}`,
        status: 'incompatible',
        title: 'เมนบอร์ดที่ใส่ร่วมกันได้',
        detail: noBoardDetail(components),
        fix: components.length > 1 ? 'เปลี่ยนชิ้นใดชิ้นหนึ่ง' : `เลือก ${PART_LABELS[components[0]]} รุ่นอื่น`,
        components,
      })
    }
  }
  issues.sort((a, b) => (a.status === b.status ? 0 : a.status === 'incompatible' ? -1 : 1))

  // ---- every product in the step being browsed, replacing that step's pick ----
  // When the other picks already rule out every board, that isn't this step's doing: nothing is marked for it.
  const openBoards = BOARD_PARTNERS.includes(category) ? boards.filter((board) => boardFits(others, board)) : []
  const options: Record<string, { status: OptionStatus; reason?: string }> = {}
  for (const candidate of candidates) {
    const trial = { ...others, [category]: candidate }
    const own = checksFor(checkBuild(trial), category).filter((c) => !c.buildOnly)
    const status = overallStatus(own)
    if (status !== 'fail' && openBoards.length && !openBoards.some((board) => boardFits(trial, board))) {
      const partners = BOARD_PARTNERS.filter((key) => key !== category && others[key])
      const alone = !boards.some((board) => boardFits({ [category]: candidate }, board))
      options[candidate.id] = { status: 'incompatible', reason: noBoardDetail(alone ? [category] : [category, ...partners]) }
      continue
    }
    // Fits as far as it could be checked, but not everything could: say so instead of a green tick.
    const shown = status === 'pass' && own.some((c) => c.skipped) ? 'unknown' : status
    options[candidate.id] = shown ? { status: optionStatus[shown], reason: optionReason(own) } : { status: 'unchecked' }
  }

  return {
    source: 'rules' as const,
    build: {
      status: issues.some((i) => i.status === 'incompatible') ? ('fail' as const) : overallStatus(checks) ?? ('empty' as const),
      passedCount: checks.filter((c) => c.status === 'pass' && !c.skipped).length,
      /** Checks nobody could do, because the shop has no spec data for a part. */
      skipped: checks.filter((c) => c.skipped).map((c) => ({ title: c.title, detail: c.detail })),
      issues,
    },
    category,
    options,
  }
}
