import { readFileSync } from 'node:fs'
import { test, expect, type BrowserContext, type Page } from '@playwright/test'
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

/** Opens every page of a group with a real record, waits until it has loaded, then runs `check` on it. */
async function openEach(page: Page, context: BrowserContext, has: (path: string) => boolean, check?: (path: string) => Promise<void>) {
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
      await expect(page.getByText(/^(กำลัง(โหลด|ตรวจสอบสิทธิ์)|Loading|Checking)/), path).toHaveCount(0, { timeout: 20_000 })
      await expect(page.getByText(/โหลดข้อมูลไม่สำเร็จ|ไม่พบหน้า|ไม่พบข้อมูล|Could not load/), path).toHaveCount(0)
      await check?.(path)
    }
    expect(crashes).toEqual([])
  } finally {
    await deleteFixtureOrder(order.id)
    await deleteFixtureCustomer(customer.id)
    await deleteFixtureAdmin(admin.id)
  }
}

for (const [group, has] of Object.entries(groups)) {
  test(`every page opens: ${group}`, async ({ page, context }) => {
    test.setTimeout(180_000)
    await openEach(page, context, has)
  })
}

// In English, what people typed must stay as typed: each such field of every answer from the backend is
// replaced with a sentence of our own (one shown only by a form error), which must not turn into English.
const TYPED_FIELDS = /^(name|firstName|lastName|customerName|fullName|username|recipientName|addressLine|subdistrict|district|province|shippingAddress|title|location|detail|brand|altText|jobTitle|authorName|senderAdminName|lastMessage|content|holderName|bankName|verifiedByName|oldItemDescription|shippingNote|note|notes|specSummary|customer|carrierName|fileName|contactName)$/
const SENTENCE = 'กรุณาระบุมูลค่าส่วนลด'
const replaceTyped = (value: unknown, key = ''): unknown =>
  Array.isArray(value) ? value.map((item) => replaceTyped(item))
  : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, replaceTyped(v, k)]))
  : typeof value === 'string' && value && TYPED_FIELDS.test(key) ? SENTENCE
  : value

for (const [group, has] of Object.entries(groups)) {
  test(`English never translates what people typed: ${group}`, async ({ page, context }) => {
    test.setTimeout(180_000)
    const english = (JSON.parse(readFileSync('src/i18n/en.json', 'utf8')) as Record<string, string>)[SENTENCE]
    expect(english).toBeTruthy()
    await context.addInitScript(() => localStorage.setItem('bvm.language', 'en'))
    await page.route('**/api/**', async (route) => {
      if (route.request().method() !== 'GET') return route.continue()
      const response = await route.fetch().catch(() => null)
      if (!response) return route.abort()
      if (!response.headers()['content-type']?.includes('json')) return route.fulfill({ response })
      return route.fulfill({ response, json: replaceTyped(await response.json()) })
    })
    const wrong: string[] = []
    await openEach(page, context, has, async (path) => {
      const found = await page.evaluate((text) => {
        const shown: string[] = []
        for (const el of document.body.querySelectorAll('*')) {
          const own = [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent ?? '').join('')
          const attributes = ['title', 'aria-label', 'alt', 'placeholder'].map((name) => el.getAttribute(name) ?? '')
          if ([own, ...attributes].some((value) => value.includes(text) || /[\u2068\u2069]/.test(value))) shown.push(el.outerHTML.slice(0, 160))
        }
        return shown.slice(0, 3)
      }, english)
      wrong.push(...found.map((html) => `${path}: ${html}`))
    })
    await page.unrouteAll({ behavior: 'ignoreErrors' })
    expect(wrong).toEqual([])
  })
}
