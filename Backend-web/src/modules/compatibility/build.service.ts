import { z } from 'zod'
import { ValidationError } from '../../lib/errors'
import { SHOP_PART_CATEGORIES, categoriesOfSlot, type ShopPartCategory } from './categories'
import { loadPartFacts, type PartFacts } from './partFacts'
import { checkBuild, checksFor, overallStatus, type RuleCheck } from './rules'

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

/** Shortest useful explanation for a card: the first fail, else the first unknown. */
function optionReason(checks: RuleCheck[]): string | undefined {
  const check = checks.find((c) => c.status === 'fail') ?? checks.find((c) => c.status === 'unknown')
  return check ? `${check.title} — ${check.detail}` : undefined
}

export async function checkBuildCompatibility(body: unknown) {
  const parsed = buildCompatibilityRequestSchema.safeParse(body)
  if (!parsed.success) throw new ValidationError(parsed.error.issues.map((i) => i.message).join(', '))
  const { selected, category } = parsed.data

  const pickedRows = await loadPartFacts({ id: { in: Object.values(selected) as string[] }, status: { not: 'inactive' } })
  const build: Partial<Record<ShopPartCategory, PartFacts>> = {}
  for (const key of SHOP_PART_CATEGORIES) {
    const row = pickedRows.find((r) => r.id === selected[key])
    if (row && row.category === key) build[key] = row
  }

  // ---- the current selection as a whole ----
  const checks = checkBuild(build)
  const issues: BuildIssue[] = checks
    .filter((c) => c.status !== 'pass')
    .map((c) => ({
      id: `${c.code}:${c.parts.map((key) => build[key]!.id).join(',')}`,
      status: c.status === 'fail' ? 'incompatible' as const : 'warning' as const,
      title: c.title,
      detail: c.detail,
      fix: c.fix,
      components: c.parts,
    }))
    .sort((a, b) => (a.status === b.status ? 0 : a.status === 'incompatible' ? -1 : 1))

  // ---- every product in the step being browsed, replacing that step's pick ----
  const others = { ...build }
  delete others[category]
  const candidates = await loadPartFacts({ category: { in: categoriesOfSlot(category) }, status: 'active' })
  const options: Record<string, { status: OptionStatus; reason?: string }> = {}
  for (const candidate of candidates) {
    const own = checksFor(checkBuild({ ...others, [category]: candidate }), category)
    const status = overallStatus(own)
    options[candidate.id] = status ? { status: optionStatus[status], reason: optionReason(own) } : { status: 'unchecked' }
  }

  return {
    source: 'rules' as const,
    build: {
      status: overallStatus(checks) ?? ('empty' as const),
      passedCount: checks.filter((c) => c.status === 'pass' && !c.skipped).length,
      /** Checks nobody could do, because the shop has no spec data for a part. */
      skipped: checks.filter((c) => c.skipped).map((c) => ({ title: c.title, detail: c.detail })),
      issues,
    },
    category,
    options,
  }
}
