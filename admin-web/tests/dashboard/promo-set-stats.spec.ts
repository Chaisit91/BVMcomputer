import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, deleteFixtureAdmin, prisma } from '../support/fixtures'

test('the dashboard counts the promo sets really in the shop, not the removed desktop PC category', async ({ page, context }) => {
  const admin = await createFixtureAdmin('super_admin')
  try {
    const count = await prisma.product.count({ where: { category: 'promo_set' } })
    await loginAs(context, admin.id, admin.role)
    await page.goto('/dashboard')
    const row = page.getByRole('link', { name: /^คอมเซ็ตโปรโมชั่น/ })
    await expect(row).toBeVisible({ timeout: 20_000 })
    const parts = (await row.locator('span.text-right').allInnerTexts()).map((text) => Number(text.replace(',', '')))
    expect(parts.reduce((sum, n) => sum + n, 0)).toBe(count)
    await expect(page.getByText('คอมพิวเตอร์ครบชุด')).toHaveCount(0)
  } finally {
    await deleteFixtureAdmin(admin.id)
  }
})
