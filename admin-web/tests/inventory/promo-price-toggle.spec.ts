import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, deleteFixtureAdmin, prisma } from '../support/fixtures'

for (const [path, category] of [
  ['gpu', 'gpu'],
  ['motherboard', 'motherboard'],
  ['air-cooler', 'air_cooler'],
  ['liquid-cooler', 'liquid_cooler'],
] as const) {
  test(`${path}: a promo price can be switched on, is checked against the normal price, and can be switched off`, async ({ page, context }) => {
    const admin = await createFixtureAdmin('inventory_manager')
    const product = await prisma.product.create({
      data: {
        sku: `PW-PROMO-${path}-${Date.now()}`, name: `PW Promo ${path}`, brand: 'ASUS', category, sellingPrice: 1000, stock: 5, status: 'inactive',
        ...(category === 'gpu' ? { gpu: { create: { series: 'RTX 50', model: 'RTX 5060', chipsetModel: 'RTX 5060', memorySize: '8GB' } } } : {}),
      },
    })
    const saved = async () => {
      const row = await prisma.product.findUniqueOrThrow({ where: { id: product.id } })
      return row.promoPrice === null ? null : Number(row.promoPrice)
    }
    const toggle = page.getByText('เปิดใช้ราคาโปรโมชัน').locator('xpath=../..').getByRole('switch')
    const price = page.locator('input[name="promoPrice"]')
    const save = page.locator('button[type="submit"]')
    const open = async () => {
      await page.goto(`/inventory/${path}/${product.id}/edit`)
      await expect(page.locator('input[name="sellingPrice"]')).toHaveValue('1000')
    }
    try {
      await loginAs(context, admin.id, admin.role)
      await open()
      await expect(toggle).toHaveAttribute('aria-checked', 'false')
      await toggle.click()
      await price.fill('1500')
      await save.click()
      await expect(page.getByText('ราคาโปรโมชั่นต้องไม่มากกว่าราคาปกติ')).toBeVisible()
      expect(await saved()).toBeNull()

      await price.fill('800')
      await expect(page.getByText('ส่วนลด ฿200')).toBeVisible()
      await save.click()
      await expect.poll(saved).toBe(800)

      await open()
      await expect(toggle).toHaveAttribute('aria-checked', 'true')
      await expect(price).toHaveValue('800')
      await toggle.click()
      await save.click()
      await expect.poll(saved).toBeNull()
    } finally {
      await prisma.product.deleteMany({ where: { id: product.id } })
      await deleteFixtureAdmin(admin.id)
    }
  })
}
