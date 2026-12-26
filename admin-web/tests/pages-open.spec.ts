import { readFileSync } from 'node:fs'
import { test, expect } from '@playwright/test'
import { loginAs } from './support/login'
import { createFixtureAdmin, createFixtureCustomer, createFixtureOrder, deleteFixtureAdmin, deleteFixtureCustomer, deleteFixtureOrder, prisma } from './support/fixtures'

// Every page in the router opens with its data: no crash, no endless "กำลังโหลด", no "โหลดไม่สำเร็จ".
// Read from the router itself, so a page added later is covered without touching this file.
const paths = [...readFileSync('src/routes/AuthRouter.tsx', 'utf8').matchAll(/<Route path="(\/[^"]+)"/g)]
  .map((match) => match[1])
  .filter((path) => !['/login', '/forgot-password', '/set-password'].includes(path))

/** A real record for the `:id` in a path; undefined when the shop has none yet. */
async function idFor(path: string) {
  const section = path.split('/')[2]
  const newest = { select: { id: true } }
  if (section === 'custom-build') return prisma.customBuild.findFirst(newest)
  if (section === 'computer-upgrade') return prisma.computerUpgrade.findFirst(newest)
  if (section === 'banners') return prisma.banner.findFirst(newest)
  if (section === 'articles') return prisma.article.findFirst(newest)
  if (section === 'coupons') return prisma.coupon.findFirst(newest)
  if (path.startsWith('/inventory')) {
    const category = section === 'promo-sets' ? 'promo_set' : section.replace('-', '_')
    return prisma.product.findFirst({ where: { category: category as never }, ...newest })
  }
}

const groups: Record<string, (path: string) => boolean> = {
  'parts A': (p) => /^\/inventory\/(cpu|gpu|motherboard|ram|storage)\b/.test(p),
  'parts B': (p) => /^\/inventory\/(case|psu|air-cooler|liquid-cooler|cooling)\b/.test(p),
  'sets, builds and upgrades': (p) => /^\/inventory\/(promo|custom|computer)/.test(p),
  'everything else': (p) => !p.startsWith('/inventory'),
}

test('every page belongs to exactly one group below', () => {
  expect(paths.length).toBeGreaterThan(60)
  for (const path of paths) expect(Object.values(groups).filter((has) => has(path)).length, path).toBe(1)
})

for (const [group, has] of Object.entries(groups)) {
  test(`every page opens: ${group}`, async ({ page, context }) => {
    test.setTimeout(180_000)
    const admin = await createFixtureAdmin('super_admin')
    const customer = await createFixtureCustomer()
    const order = await createFixtureOrder()
    const crashes: string[] = []
    page.on('pageerror', (error) => crashes.push(`${page.url()} ${error.message}`))
    try {
      const chat = await prisma.chatConversation.create({ data: { customerId: customer.id } })
      const own: Record<string, string> = { ':userId': customer.id, ':conversationId': chat.id, ':adminId': admin.id }
      await loginAs(context, admin.id, admin.role)
      for (const path of paths.filter(has)) {
        const param = path.match(/:\w+/)?.[0]
        const id = param && (own[param] ?? (path.startsWith('/manage/orders') ? order.id : (await idFor(path))?.id))
        if (param && !id) continue // nothing of this kind in the shop to open
        await page.goto(param ? path.replace(param, id!) : path)
        await expect(page.locator('main, h1').first(), path).toBeVisible({ timeout: 20_000 })
        await expect(page.getByText(/^กำลัง(โหลด|ตรวจสอบสิทธิ์)/), path).toHaveCount(0, { timeout: 20_000 })
        await expect(page.getByText(/โหลดข้อมูลไม่สำเร็จ|ไม่พบหน้า|ไม่พบข้อมูล/), path).toHaveCount(0)
      }
      expect(crashes).toEqual([])
    } finally {
      await deleteFixtureOrder(order.id)
      await deleteFixtureCustomer(customer.id)
      await deleteFixtureAdmin(admin.id)
    }
  })
}
