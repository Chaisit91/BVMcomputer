import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, deleteFixtureAdmin } from '../support/fixtures'

test('the promo set list draws a few cards first and reaches the last one by scrolling', async ({ page, context }) => {
  const admin = await createFixtureAdmin('super_admin')
  try {
    await loginAs(context, admin.id, admin.role)
    const sets = Array.from({ length: 60 }, (_, i) => ({
      id: `s${i}`, code: `C${i}`, name: `Set number ${i}`, status: 'active', specSummary: '-',
      regularPrice: 100, promoPrice: 90, stock: 1, images: [],
    }))
    await page.route('**/api/promo-sets*', (route) => route.fulfill({ json: sets }))
    await page.goto('/inventory/promo-sets')
    const cards = page.getByRole('heading', { name: /^Set number/ })
    await expect(cards.first()).toBeVisible()
    expect(await cards.count()).toBeLessThan(60)

    await expect(async () => {
      await page.mouse.move(600, 400)
      await page.mouse.wheel(0, 3000)
      await expect(cards).toHaveCount(60, { timeout: 300 })
    }).toPass({ timeout: 15000 })

    // Searching still looks through every set, not only the drawn ones.
    await page.getByPlaceholder('ค้นหาด้วยชื่อหรือรหัสเซ็ต...').fill('Set number 59')
    await expect(cards).toHaveCount(1)
  } finally {
    await deleteFixtureAdmin(admin.id)
  }
})
