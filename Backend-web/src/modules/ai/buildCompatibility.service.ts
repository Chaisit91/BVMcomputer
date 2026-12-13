import { z } from 'zod'
import { ValidationError } from '../../lib/errors'
import { prisma } from '../../lib/prisma'
import { aiService, type AiCheck } from './ai.service'
import { SHOP_PART_CATEGORIES, type ShopPartCategory } from './aiCategory'
import { withAiIds } from './aiMapping'
import { checkAdvice, checkReason, checkTitle } from './checkText'

// POST /api/public/build/compatibility — the storefront's PC builder
// (frontendweb BuildCategoryPage). Given the parts picked so far and the step
// being browsed, answers:
//   build:   the AI's verdict on the current selection (issues in Thai)
//   options: a verdict for every shop product in that step, as if it replaced
//            the current pick — so the page can mark what fits before a click.
// Two AI calls per request, whatever the number of products.

const CANDIDATE_BATCH = 300 // /v1/check-candidates limit

export const buildCompatibilityRequestSchema = z.object({
  selected: z.partialRecord(z.enum(SHOP_PART_CATEGORIES), z.string().trim().min(1).max(200)).default({}),
  category: z.enum(SHOP_PART_CATEGORIES),
}).strict()

type OptionStatus = 'compatible' | 'warning' | 'incompatible' | 'unchecked' | 'unmapped'

interface BuildIssue {
  id: string
  status: 'incompatible' | 'warning'
  title: string
  detail: string
  fix?: string
  components: ShopPartCategory[]
}

const LABELS: Record<ShopPartCategory, string> = {
  cpu: 'CPU', gpu: 'การ์ดจอ', motherboard: 'เมนบอร์ด', ram: 'แรม',
  storage: 'สตอเรจ', psu: 'พาวเวอร์ซัพพลาย', case: 'เคส', cooling: 'ชุดระบายความร้อน',
}

const optionStatus: Record<'pass' | 'fail' | 'unknown' | 'unchecked', OptionStatus> = {
  pass: 'compatible', fail: 'incompatible', unknown: 'warning', unchecked: 'unchecked',
}

/** Shortest useful explanation for a card: the first failing check, else the first unknown one. */
function optionReason(checks: AiCheck[]): string | undefined {
  const check = checks.find((c) => c.status === 'fail') ?? checks.find((c) => c.status === 'unknown')
  if (!check) return undefined
  const reason = checkReason(check)
  return reason ? `${checkTitle(check)} — ${reason}` : checkTitle(check)
}

export async function checkBuildCompatibility(body: unknown) {
  const parsed = buildCompatibilityRequestSchema.safeParse(body)
  if (!parsed.success) throw new ValidationError(parsed.error.issues.map((i) => i.message).join(', '))
  const { selected, category } = parsed.data

  const selectedRows = await withAiIds(await prisma.product.findMany({
    where: { id: { in: Object.values(selected) as string[] } },
    select: { id: true, name: true, category: true },
  }))
  const byId = new Map(selectedRows.map((row) => [row.id, row]))
  const picked = SHOP_PART_CATEGORIES.flatMap((key) => {
    const row = selected[key] ? byId.get(selected[key]!) : undefined
    return row && row.category === key ? [{ key, row }] : []
  })
  const keyOfAiId = new Map(picked.filter((p) => p.row.aiCatalogId).map((p) => [p.row.aiCatalogId!, p.key]))

  // ---- the current selection as a whole ----
  const issues: BuildIssue[] = picked.filter((p) => !p.row.aiCatalogId).map((p) => ({
    id: `unmapped-${p.key}`,
    status: 'warning' as const,
    title: `ยังไม่มีข้อมูลสเปก${LABELS[p.key]}ในระบบตรวจสอบ`,
    detail: `${p.row.name} ยังตรวจความเข้ากันได้อัตโนมัติไม่ได้`,
    fix: 'สอบถามแอดมินเพื่อยืนยันก่อนสั่งซื้อ',
    components: [p.key],
  }))
  const allAiIds = [...keyOfAiId.keys()]
  let buildStatus: 'pass' | 'fail' | 'unknown' | 'empty' = 'empty'
  let passedCount = 0
  if (allAiIds.length) {
    const evaluation = await aiService.evaluate(allAiIds, 'gaming')
    const assessment = evaluation.selection.assessment
    buildStatus = assessment.status
    passedCount = assessment.applicable_checks.filter((c) => c.status === 'pass').length
    for (const c of assessment.applicable_checks) {
      if (c.status === 'pass') continue
      issues.push({
        id: `${c.code}:${c.part_ids.join(',')}`,
        status: c.status === 'fail' ? 'incompatible' : 'warning',
        title: checkTitle(c),
        detail: checkReason(c),
        fix: checkAdvice(c),
        components: [...new Set(c.part_ids.map((id) => keyOfAiId.get(id)).filter((k): k is ShopPartCategory => Boolean(k)))],
      })
    }
  }
  issues.sort((a, b) => (a.status === b.status ? 0 : a.status === 'incompatible' ? -1 : 1))

  // ---- every shop product in the step being browsed ----
  const candidates = await withAiIds(await prisma.product.findMany({
    where: { category, status: 'active' },
    select: { id: true },
  }))
  // The browsed step's own pick is what a candidate would replace.
  const otherAiIds = picked.filter((p) => p.key !== category && p.row.aiCatalogId).map((p) => p.row.aiCatalogId!)
  const candidateAiIds = [...new Set(candidates.map((c) => c.aiCatalogId).filter((id): id is string => Boolean(id)))]
  const verdicts = new Map<string, { status: OptionStatus; reason?: string }>()
  for (let i = 0; i < candidateAiIds.length; i += CANDIDATE_BATCH) {
    const batch = candidateAiIds.slice(i, i + CANDIDATE_BATCH)
    // A candidate that is also in the selection is checked against the others only.
    const { results } = await aiService.checkCandidates([...new Set(otherAiIds)], batch)
    for (const r of results) verdicts.set(r.part_id, { status: optionStatus[r.status], reason: optionReason(r.checks) })
  }
  const options = Object.fromEntries(candidates.map((c) => [
    c.id,
    c.aiCatalogId ? verdicts.get(c.aiCatalogId) ?? { status: 'unmapped' as const } : { status: 'unmapped' as const },
  ]))

  return {
    source: 'ai' as const,
    build: { status: buildStatus, passedCount, issues },
    category,
    options,
  }
}
