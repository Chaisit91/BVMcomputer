import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, deleteFixtureAdmin } from '../support/fixtures'

const products = [
  { id: 'long', name: 'AMD RYZEN 7 7700X3D 4.5 GHz 8C/16T / X670 / RX 9070 XT 16GB / 32GB DDR5 5600MHz / M.2 1TB / 850W (80+GOLD) / CS360', category: 'promo_set', stock: 0, status: 'out_of_stock' },
  { id: 'board', name: 'MAINBOARD B650', category: 'motherboard', stock: 2, status: 'low_stock' },
  { id: 'fine', name: 'RAM 16GB', category: 'ram', stock: 90, status: 'in_stock' },
]

test('low stock: emptiest first, a long name stays on two lines, and "เติมสต็อก" opens that product', async ({ page, context }) => {
  const admin = await createFixtureAdmin('super_admin')
  try {
    await loginAs(context, admin.id, admin.role)
    await page.route('**/api/dashboard/products', (route) => route.fulfill({ json: products }))
    await page.goto('/dashboard')
    const rows = page.locator('section', { hasText: 'สินค้าใกล้หมด / หมดสต็อก' }).last().getByRole('listitem')
    await expect(rows).toHaveCount(2, { timeout: 15_000 })
    await expect(rows.nth(0)).toContainText('หมดสต็อก')
    await expect(rows.nth(1)).toContainText('เหลือ 2 ชิ้น')
    const name = rows.nth(0).locator('p')
    expect((await name.boundingBox())!.height).toBeLessThan(45)
    const button = rows.nth(1).getByRole('link', { name: 'เติมสต็อก' })
    expect((await button.boundingBox())!.height).toBeLessThan(32)
    await button.click()
    await expect(page).toHaveURL(/\/inventory\/motherboard\/board\/edit$/)
  } finally {
    await deleteFixtureAdmin(admin.id)
  }
})
