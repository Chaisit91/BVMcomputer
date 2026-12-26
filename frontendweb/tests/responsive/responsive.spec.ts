import { test, expect, type Page } from '@playwright/test'
import { openCheckout, reachPaymentStage } from '../support/app'

const VIEWPORTS = [
  { name: 'mobile', width: 375, height: 700 },
  { name: 'tablet', width: 768, height: 900 },
  { name: 'desktop', width: 1280, height: 900 },
]

// Nothing may push the page wider than the screen (a horizontal scrollbar is the usual symptom).
async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(1)
}

for (const vp of VIEWPORTS) {
  test.describe(`Responsive — ${vp.name} (${vp.width}px)`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } })

    for (const path of ['/', '/category/cpu', '/product/case/case1', '/register', '/forgot-password', '/cart']) {
      test(`${path} has no horizontal overflow`, async ({ page }) => {
        await page.goto(path)
        await expect(page.locator('main')).toBeVisible()
        await expectNoHorizontalOverflow(page)
      })
    }

    test('checkout step 1 has no horizontal overflow and the cards stay inside the screen', async ({ page }) => {
      await openCheckout(page, { tax: true })
      await page.getByRole('checkbox', { name: 'ขอใบกำกับภาษี' }).check()
      await expectNoHorizontalOverflow(page)
      for (const card of await page.getByRole('radio', { name: /จัดส่ง/ }).all()) {
        const box = await card.boundingBox()
        expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(vp.width)
      }
    })

    test('checkout step 2 has no horizontal overflow', async ({ page }) => {
      await openCheckout(page)
      await reachPaymentStage(page)
      await expectNoHorizontalOverflow(page)
    })

    test('the login popup fits the screen', async ({ page }) => {
      await page.goto('/')
      await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).first().click()
      const box = await page.getByRole('dialog').boundingBox()
      expect(box?.x).toBeGreaterThanOrEqual(0)
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(vp.width)
      expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(vp.height + 1)
    })
  })
}

test.describe('Responsive — layout switches', () => {
  test('register keeps its two-column rows on desktop and stacks on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.goto('/register')
    const first = await page.getByPlaceholder('กรอกชื่อ').boundingBox()
    const last = await page.getByPlaceholder('กรอกนามสกุล').boundingBox()
    expect(Math.abs((first?.y ?? 0) - (last?.y ?? 99))).toBeLessThan(4) // same row

    await page.setViewportSize({ width: 375, height: 700 })
    const firstM = await page.getByPlaceholder('กรอกชื่อ').boundingBox()
    const lastM = await page.getByPlaceholder('กรอกนามสกุล').boundingBox()
    expect((lastM?.y ?? 0) - (firstM?.y ?? 0)).toBeGreaterThan(20) // stacked
  })

  test('checkout shipping options sit side by side on desktop and stack on mobile', async ({ page }) => {
    await openCheckout(page)
    await page.setViewportSize({ width: 1280, height: 900 })
    const options = page.getByRole('radio', { name: /จัดส่ง/ })
    await expect(options).toHaveCount(2)
    const [a, b] = await options.all()
    expect(Math.abs(((await a.boundingBox())?.y ?? 0) - ((await b.boundingBox())?.y ?? 99))).toBeLessThan(4)

    await page.setViewportSize({ width: 375, height: 700 })
    expect(((await b.boundingBox())?.y ?? 0) - ((await a.boundingBox())?.y ?? 0)).toBeGreaterThan(40)
  })
})
