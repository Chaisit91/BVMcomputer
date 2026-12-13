import { test, expect, type APIRequestContext } from '@playwright/test'
import { createFixtureAdmin, deleteFixtureAdmin, prisma } from '../support/fixtures'
import { sessionCookieHeader } from '../support/jwt'

// TC-AI-01..TC-AI-14: the storefront PC builder / upgrade advisor against the
// real PC-builder AI service (scripts/pc_builder/server.py on :8765) and real
// shop products already linked to it (Product.aiCatalogId).
//
// Needs: Backend-web + the AI service running, and the shop catalog's AI links
// (admin-web -> ระบบ AI ตรวจสเปก). Shop products are looked up by name; the
// few "[TEST]" products created here are active only for the run's duration.
//
// SKIPPED: Product.aiCatalogId was dropped on 2026-12-12 for the database
// redesign, so no product can be mapped (src/modules/ai/aiMapping.ts). When the
// new mapping storage exists, point the lookups and fixtureProduct() below at
// it and remove this skip.
test.skip(true, 'AI mapping storage removed (Product.aiCatalogId dropped) — see src/modules/ai/aiMapping.ts')

type Issue = { status: string; title: string; detail: string; components: string[] }
type BuildResult = {
  source: string
  build: { status: string; passedCount: number; issues: Issue[] }
  category: string
  options: Record<string, { status: string; reason?: string }>
}

// Real shop products, chosen for their known socket / DDR generation.
const NAMES = {
  cpuLga1700: 'Intel Core i3 14100',
  cpuLga1851: 'Intel Core Ultra 5 245K',
  cpuAm5: 'AMD Ryzen 7 9800X3D',
  cpuAm4: 'AMD Ryzen 7 5700X3D',
  boardLga1700: 'ASUS B760M MAX GAMING WIFI',
  boardLga1851: 'MSI PRO B860-P LGA1851 DDR5 ATX',
  boardAm5: 'AsRock B850 Rock WIFI7',
  boardAm4: 'Gigabyte B550 EAGLE WIFI6 AM4 DDR4 ATX',
  ramDdr5: 'Corsair Vengeance RGB 32GB (2x16GB) DDR5 6000 CL30',
  ramDdr4: 'Kingston FURY Beast 32GB (2x16GB) DDR4 3200 CL16 B',
} as const
type Key = keyof typeof NAMES

const shop = {} as Record<Key, { id: string; aiCatalogId: string }>
const fixtureIds: string[] = []
let fixtureCounter = 0

async function fixtureProduct(category: 'motherboard' | 'ram', name: string, aiCatalogId: string | null, sellingPrice = 1000) {
  fixtureCounter += 1
  const row = await prisma.product.create({
    data: {
      category,
      sku: `PW-AI-${Date.now()}-${fixtureCounter}`,
      name: `[TEST] ${name}`,
      sellingPrice,
      stock: 5,
      status: 'active',
      publishImmediately: false,
      aiCatalogId,
    },
    select: { id: true },
  })
  fixtureIds.push(row.id)
  return row.id
}

async function checkBuild(request: APIRequestContext, selected: Record<string, string>, category: string) {
  const res = await request.post('/api/public/build/compatibility', { data: { selected, category } })
  expect(res.status(), await res.text()).toBe(200)
  return (await res.json()) as BuildResult
}

const socketIssue = (r: BuildResult) => r.build.issues.find((i) => i.title.includes('socket'))

test.beforeAll(async ({ request }) => {
  const health = await request.get('/api/public/build/compatibility').catch(() => null)
  expect(health, 'Backend-web must be running').not.toBeNull()
  for (const [key, name] of Object.entries(NAMES) as [Key, string][]) {
    const row = await prisma.product.findFirst({
      where: { name: { startsWith: name }, aiCatalogId: { not: null } },
      select: { id: true, aiCatalogId: true },
    })
    expect(row, `shop product "${name}" must exist and be linked to the AI catalog`).not.toBeNull()
    shop[key] = { id: row!.id, aiCatalogId: row!.aiCatalogId! }
  }
})

test.afterAll(async () => {
  if (fixtureIds.length) await prisma.product.deleteMany({ where: { id: { in: fixtureIds } } })
})

test.describe('PC builder — whole-build verdict', () => {
  test('TC-AI-01 matching socket (LGA1700 CPU + LGA1700 board) has no conflict', async ({ request }) => {
    const r = await checkBuild(request, { cpu: shop.cpuLga1700.id, motherboard: shop.boardLga1700.id }, 'ram')
    expect(r.source).toBe('ai')
    expect(r.build.status).not.toBe('fail')
    expect(r.build.issues.filter((i) => i.status === 'incompatible')).toEqual([])
    expect(r.build.passedCount).toBeGreaterThan(0)
  })

  test('TC-AI-02 LGA1700 CPU + LGA1851 board fails on socket, in Thai, pointing at both parts', async ({ request }) => {
    const r = await checkBuild(request, { cpu: shop.cpuLga1700.id, motherboard: shop.boardLga1851.id }, 'ram')
    expect(r.build.status).toBe('fail')
    const issue = socketIssue(r)!
    expect(issue.status).toBe('incompatible')
    expect(issue.title).toBe('CPU กับเมนบอร์ดใช้ socket คนละแบบ')
    expect(issue.detail).toContain('LGA1700')
    expect(issue.detail).toContain('LGA1851')
    expect(issue.components.sort()).toEqual(['cpu', 'motherboard'])
  })

  test('TC-AI-03 AM5 CPU + AM4 board fails on socket', async ({ request }) => {
    const r = await checkBuild(request, { cpu: shop.cpuAm5.id, motherboard: shop.boardAm4.id }, 'ram')
    expect(r.build.status).toBe('fail')
    expect(socketIssue(r)?.detail).toMatch(/AM5.*AM4/)
  })

  test('TC-AI-04 DDR4 RAM on a DDR5 board fails on memory generation', async ({ request }) => {
    const r = await checkBuild(request, { cpu: shop.cpuAm5.id, motherboard: shop.boardAm5.id, ram: shop.ramDdr4.id }, 'gpu')
    expect(r.build.status).toBe('fail')
    const ddr = r.build.issues.find((i) => i.status === 'incompatible' && i.components.includes('ram'))
    expect(ddr, JSON.stringify(r.build.issues)).toBeTruthy()
    expect(`${ddr!.title} ${ddr!.detail}`).toMatch(/DDR/)
  })

  test('TC-AI-05 a consistent AM4 + DDR4 build has no conflict', async ({ request }) => {
    const r = await checkBuild(request, { cpu: shop.cpuAm4.id, motherboard: shop.boardAm4.id, ram: shop.ramDdr4.id }, 'gpu')
    expect(r.build.status).not.toBe('fail')
    expect(r.build.issues.filter((i) => i.status === 'incompatible')).toEqual([])
  })

  test('TC-AI-06 a selected product with no AI link is reported, not silently passed', async ({ request }) => {
    const unlinked = await fixtureProduct('motherboard', 'Board without AI link', null)
    const r = await checkBuild(request, { cpu: shop.cpuLga1700.id, motherboard: unlinked }, 'ram')
    const issue = r.build.issues.find((i) => i.components.includes('motherboard'))
    expect(issue?.status).toBe('warning')
    expect(issue?.title).toContain('ยังไม่มีข้อมูลสเปก')
  })

  test('TC-AI-07 nothing selected yet: build is empty with no issues', async ({ request }) => {
    const r = await checkBuild(request, {}, 'cpu')
    expect(r.build).toEqual({ status: 'empty', passedCount: 0, issues: [] })
  })
})

test.describe('PC builder — marks on the options of the step being browsed', () => {
  test('TC-AI-08 boards are marked by socket for the chosen CPU; unlinked ones stay unmarked', async ({ request }) => {
    const fits = await fixtureProduct('motherboard', 'LGA1700 board', shop.boardLga1700.aiCatalogId)
    const clashes = await fixtureProduct('motherboard', 'AM5 board', shop.boardAm5.aiCatalogId)
    const unlinked = await fixtureProduct('motherboard', 'Unlinked board', null)
    const r = await checkBuild(request, { cpu: shop.cpuLga1700.id }, 'motherboard')
    expect(r.category).toBe('motherboard')
    expect(r.options[fits].status).not.toBe('incompatible')
    expect(r.options[clashes].status).toBe('incompatible')
    expect(r.options[clashes].reason).toContain('socket')
    expect(r.options[unlinked].status).toBe('unmapped')
  })

  test('TC-AI-09 an option replaces the current pick of its own step', async ({ request }) => {
    // The AM5 board currently picked clashes with the CPU, but browsing boards must judge
    // each candidate on its own — the LGA1700 one still fits.
    const fits = await fixtureProduct('motherboard', 'LGA1700 board (replacement)', shop.boardLga1700.aiCatalogId)
    const r = await checkBuild(request, { cpu: shop.cpuLga1700.id, motherboard: shop.boardAm5.id }, 'motherboard')
    expect(r.build.status).toBe('fail')
    expect(r.options[fits].status).not.toBe('incompatible')
  })

  test('TC-AI-10 an existing conflict elsewhere does not mark every option of another step', async ({ request }) => {
    const ddr5 = await fixtureProduct('ram', 'DDR5 kit', shop.ramDdr5.aiCatalogId)
    const ddr4 = await fixtureProduct('ram', 'DDR4 kit', shop.ramDdr4.aiCatalogId)
    // CPU/board socket clash (LGA1700 + LGA1851 board, DDR5) — RAM options are judged on their own checks.
    const r = await checkBuild(request, { cpu: shop.cpuLga1700.id, motherboard: shop.boardLga1851.id }, 'ram')
    expect(r.build.status).toBe('fail')
    expect(r.options[ddr5].status).not.toBe('incompatible')
    expect(r.options[ddr4].status).toBe('incompatible')
    expect(r.options[ddr4].reason).toMatch(/DDR/)
  })

  test('TC-AI-11 first pick: options have nothing to be checked against yet', async ({ request }) => {
    const board = await fixtureProduct('motherboard', 'First pick board', shop.boardAm5.aiCatalogId)
    const r = await checkBuild(request, {}, 'motherboard')
    expect(r.options[board].status).toBe('unchecked')
  })
})

test.describe('PC builder — input validation', () => {
  test('TC-AI-12 bad requests are rejected with 400', async ({ request }) => {
    for (const data of [
      { selected: {}, category: 'keyboard' },
      { selected: { gpu: 123 }, category: 'cpu' },
      { selected: { mouse: 'x' }, category: 'cpu' },
      { selected: {}, category: 'cpu', extra: true },
      {},
    ]) {
      const res = await request.post('/api/public/build/compatibility', { data })
      expect(res.status(), JSON.stringify(data)).toBe(400)
    }
  })
})

test.describe('Upgrade advisor and admin AI routes', () => {
  test('TC-AI-13 upgrade analysis flags the socket clash and proposes a shop board that fits', async ({ request }) => {
    // Make sure the shop sells at least one active LGA1700 board to propose.
    await fixtureProduct('motherboard', 'LGA1700 board for upgrade', shop.boardLga1700.aiCatalogId, 2500)
    const res = await request.post('/api/public/upgrade/analyze', {
      data: {
        currentSpec: { cpu: { productId: shop.cpuLga1700.id }, motherboard: { productId: shop.boardAm5.id } },
        upgrades: {}, unknownParts: [], budget: '', usage: 'เล่นเกม (Gaming)', games: '',
      },
    })
    expect(res.status(), await res.text()).toBe(200)
    const body = await res.json()
    expect(body.source).toBe('ai')
    expect(body.checks.some((c: Issue) => c.status === 'incompatible' && c.title.includes('socket'))).toBe(true)
    expect(body.score).toBeLessThan(100)
    const fix = body.recommendations.find((r: { label: string }) => r.label === 'แก้ปัญหาที่พบ')
    expect(fix, JSON.stringify(body.recommendations)).toBeTruthy()
    // The proposed fix must itself fit the CPU the customer kept.
    expect(fix.category).toBe('motherboard')
    const check = await checkBuild(request, { cpu: shop.cpuLga1700.id, motherboard: fix.product.productId }, 'ram')
    expect(check.build.status).not.toBe('fail')
  })

  test('TC-AI-14 mapping routes need an inventory login and reject a wrong-category AI part', async ({ request }) => {
    expect((await request.get('/api/ai/mappings')).status()).toBe(401)
    const admin = await createFixtureAdmin('inventory_manager')
    try {
      const headers = { Cookie: sessionCookieHeader(admin.id, admin.role) }
      const list = await request.get('/api/ai/mappings?category=cpu&status=mapped', { headers })
      expect(list.status()).toBe(200)
      expect((await list.json()).counts.mapped).toBeGreaterThan(0)
      const board = await fixtureProduct('motherboard', 'Mapping target', null)
      // A CPU's AI part on a motherboard product must be refused.
      const wrong = await request.put(`/api/ai/mappings/${board}`, { headers, data: { aiCatalogId: shop.cpuLga1700.aiCatalogId } })
      expect(wrong.status()).toBe(400)
      const right = await request.put(`/api/ai/mappings/${board}`, { headers, data: { aiCatalogId: shop.boardLga1700.aiCatalogId } })
      expect(right.status()).toBe(200)
      expect((await right.json()).aiName).toBeTruthy()
    } finally {
      await deleteFixtureAdmin(admin.id)
    }
  })
})
